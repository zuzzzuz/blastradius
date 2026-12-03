import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

PROJECT_DIR = Path(__file__).resolve().parents[2]
SCREENSHOTS_DIR = PROJECT_DIR / "screenshots"
SUBMISSION_DIR = PROJECT_DIR / "submission"
BASE_URL = "http://127.0.0.1:5180"
FPS = 12


def find_ffmpeg() -> Path:
    local_app_data = os.environ.get("LOCALAPPDATA", "")
    if local_app_data:
        ms_pw = Path(local_app_data) / "ms-playwright"
        if ms_pw.exists():
            for candidate in sorted(ms_pw.glob("ffmpeg-*/ffmpeg-win64.exe"), reverse=True):
                if candidate.exists():
                    return candidate
            for candidate in sorted(ms_pw.glob("ffmpeg-*/ffmpeg.exe"), reverse=True):
                if candidate.exists():
                    return candidate
    which_ff = shutil.which("ffmpeg")
    if which_ff:
        return Path(which_ff)
    raise RuntimeError("Could not locate ffmpeg binary for video encoding.")


def wait_for_server(timeout_s: float = 25.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"{BASE_URL}/api/state?scenarioId=auto_ecu", timeout=2) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.3)
    raise RuntimeError("Local BlastRadius dev server did not start within timeout.")


def reset_backend_state() -> None:
    req = urllib.request.Request(
        f"{BASE_URL}/api/reset-all",
        data=b"{}",
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        assert resp.status == 200, f"Reset failed with HTTP {resp.status}"


def kill_process_tree(pid: int) -> None:
    if os.name == "nt":
        subprocess.run(
            ["taskkill", "/F", "/T", "/PID", str(pid)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
    else:
        try:
            os.kill(pid, 9)
        except OSError:
            pass


def click_starmap_node(page, node_id: str) -> None:
    canvas = page.get_by_test_id("blast-starmap")
    raw = canvas.get_attribute("data-nodes")
    assert raw, "StarMap data-nodes attribute was not populated"
    node_map = json.loads(raw)
    assert node_id in node_map, f"Node {node_id} not found in {list(node_map.keys())}"
    box = canvas.bounding_box()
    assert box is not None, "StarMap canvas bounding box unavailable"
    pt = node_map[node_id]
    page.mouse.click(box["x"] + pt["x"], box["y"] + pt["y"])


class VideoRecorder:
    def __init__(self, page, out_path: Path, ffmpeg_bin: Path, fps: int = FPS):
        self.page = page
        self.out_path = out_path
        self.fps = fps
        self.cdp = page.context.new_cdp_session(page)
        self.frame_count = 0
        self.proc = subprocess.Popen(
            [
                str(ffmpeg_bin),
                "-y",
                "-f",
                "image2pipe",
                "-vcodec",
                "mjpeg",
                "-framerate",
                str(fps),
                "-i",
                "pipe:0",
                "-c:v",
                "libvpx",
                "-b:v",
                "2800k",
                "-pix_fmt",
                "yuv420p",
                str(out_path),
            ],
            stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )

    def set_subtitle(self, tag: str, text: str) -> None:
        self.page.evaluate(
            """([tag, text]) => {
              let bar = document.getElementById('demo-subtitle-bar');
              if (!bar) {
                bar = document.createElement('div');
                bar.id = 'demo-subtitle-bar';
                bar.style.cssText = [
                  'position:fixed',
                  'left:50%',
                  'bottom:14px',
                  'transform:translateX(-50%)',
                  'z-index:99999',
                  'display:flex',
                  'align-items:center',
                  'gap:12px',
                  'max-width:1120px',
                  'padding:11px 22px',
                  'border-radius:16px',
                  'background:rgba(5,9,20,0.94)',
                  'border:2px solid rgba(56,189,248,0.75)',
                  'box-shadow:0 12px 32px rgba(0,0,0,0.65)',
                  'font-family:Inter,system-ui,-apple-system,sans-serif',
                  'pointer-events:none'
                ].join(';');
                document.body.appendChild(bar);
              }
              bar.innerHTML = '';
              const badge = document.createElement('span');
              badge.textContent = tag;
              badge.style.cssText = [
                'padding:4px 10px',
                'border-radius:9px',
                'background:rgba(56,189,248,0.2)',
                'border:1px solid rgba(56,189,248,0.55)',
                'color:#7dd3fc',
                'font-size:13px',
                'font-weight:900',
                'letter-spacing:0.06em',
                'white-space:nowrap'
              ].join(';');
              const msg = document.createElement('span');
              msg.textContent = text;
              msg.style.cssText = [
                'color:#f8fafc',
                'font-size:18px',
                'font-weight:800',
                'line-height:1.25',
                'letter-spacing:-0.01em'
              ].join(';');
              bar.appendChild(badge);
              bar.appendChild(msg);
            }""",
            [tag, text],
        )

    def capture_for(self, seconds: float) -> None:
        import base64

        frames = max(1, int(round(seconds * self.fps)))
        frame_dt = 1.0 / self.fps
        for _ in range(frames):
            t0 = time.perf_counter()
            shot = self.cdp.send("Page.captureScreenshot", {"format": "jpeg", "quality": 88})
            raw = base64.b64decode(shot["data"])
            assert self.proc.stdin is not None
            self.proc.stdin.write(raw)
            self.frame_count += 1
            elapsed = time.perf_counter() - t0
            if elapsed < frame_dt:
                time.sleep(frame_dt - elapsed)

    def finish(self) -> float:
        assert self.proc.stdin is not None
        self.proc.stdin.close()
        stderr_out = self.proc.stderr.read().decode("utf-8", errors="ignore") if self.proc.stderr else ""
        rc = self.proc.wait(timeout=60)
        if rc != 0:
            raise RuntimeError(f"ffmpeg failed with exit code {rc}: {stderr_out[-600:]}")
        return self.frame_count / self.fps


def main() -> int:
    SCREENSHOTS_DIR.mkdir(parents=True, exist_ok=True)
    SUBMISSION_DIR.mkdir(parents=True, exist_ok=True)
    ffmpeg_bin = find_ffmpeg()
    print(f"[INFO] Using ffmpeg binary: {ffmpeg_bin.name}")

    server_proc = subprocess.Popen(
        ["cmd", "/c", "npm run dev:local"] if os.name == "nt" else ["npm", "run", "dev:local"],
        cwd=str(PROJECT_DIR),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )

    console_errors: list[str] = []
    page_errors: list[str] = []

    def attach_error_listeners(p_obj):
        def on_console(m):
            if m.type == "error":
                print(f"[CONSOLE ERROR] {m.text}")
                console_errors.append(m.text)

        def on_pageerr(e):
            print(f"[PAGE ERROR] {e}")
            page_errors.append(str(e))

        p_obj.on("console", on_console)
        p_obj.on("pageerror", on_pageerr)

    try:
        wait_for_server()
        print("[PASS] Local BlastRadius cockpit server live on port 5180")

        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome", headless=True)

            # ------------------------------------------------------------------
            # 1. Capture 1280x800 Zero-Toolbar Marketing Cover
            # ------------------------------------------------------------------
            reset_backend_state()
            cover_ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
            cover_page = cover_ctx.new_page()
            attach_error_listeners(cover_page)
            cover_page.goto(f"{BASE_URL}/?cover=1", wait_until="networkidle")
            cover_page.wait_for_timeout(1200)
            cover_path = SUBMISSION_DIR / "devpost_cover_1280x800.png"
            cover_page.screenshot(path=str(cover_path))
            cover_ctx.close()
            print(f"[PASS] Saved 1280x800 Devpost cover -> {cover_path.relative_to(PROJECT_DIR)}")

            # ------------------------------------------------------------------
            # 2. Functional E2E Verification + 4 HD Retina Screenshots (1280x800 @2x)
            # ------------------------------------------------------------------
            reset_backend_state()
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
            page = ctx.new_page()
            attach_error_listeners(page)
            page.goto(BASE_URL, wait_until="networkidle")
            page.wait_for_timeout(1000)

            # Verify initial ISO 26262 NO-GO state & Spec Drift Diff
            assert page.get_by_test_id("spec-drift-diff").is_visible(), "Spec Drift Diff should be visible"
            score_text = page.locator("body").inner_text()
            assert "38" in score_text and "NO-GO" in score_text, "Expected initial 38/100 NO-GO score"

            # Screenshot 1: NO-GO Cockpit + Pulsing StarMap + Spec Drift Diff
            shot1 = SCREENSHOTS_DIR / "01_cockpit_nogo_starmap.png"
            page.screenshot(path=str(shot1))
            print(f"[PASS] Saved Screenshot 1 -> {shot1.relative_to(PROJECT_DIR)}")

            # Test clicking another node on canvas StarMap -> then back to spec-iso
            click_starmap_node(page, "inc-p1")
            page.wait_for_timeout(350)
            assert "INC-P1-409" in page.get_by_test_id("evidence-inspector").inner_text()
            click_starmap_node(page, "spec-iso")
            page.wait_for_timeout(350)

            # Trigger Rovo Autonomous Remediation -> assert 3 subtasks created & score jumps
            page.get_by_test_id("rovo-remediate-btn").click()
            page.wait_for_timeout(700)
            assert "3 linked" in page.get_by_test_id("subtask-count").inner_text()
            assert "91" in page.locator("body").inner_text()

            # Issue Signed Confluence Readiness Certificate -> assert 94/100 GO + Modal
            page.get_by_test_id("issue-cert-btn").click()
            page.wait_for_timeout(800)
            assert page.get_by_test_id("certificate-modal").is_visible()
            assert "94/100" in page.get_by_test_id("certificate-modal").inner_text()

            # Screenshot 2: Remediated GO FOR LAUNCH + Signed Confluence Readiness Cert Modal
            shot2 = SCREENSHOTS_DIR / "02_rovo_remediated_go_cert.png"
            page.screenshot(path=str(shot2))
            print(f"[PASS] Saved Screenshot 2 -> {shot2.relative_to(PROJECT_DIR)}")

            # Close modal -> switch to MedTech FDA preset + Jira Issue Glance tab
            page.get_by_test_id("certificate-modal").locator("button").first.click()
            page.wait_for_timeout(300)
            page.get_by_test_id("scenario-btn-medtech_pump").click()
            page.wait_for_timeout(600)
            page.get_by_test_id("tab-issue-glance").click()
            page.wait_for_timeout(800)
            assert "FDA 21 CFR Part 11" in page.locator("body").inner_text()

            # Screenshot 3: MedTech FDA 21 CFR Part 11 in Jira Issue Glance view
            shot3 = SCREENSHOTS_DIR / "03_jira_issue_glance_and_medtech.png"
            page.screenshot(path=str(shot3))
            print(f"[PASS] Saved Screenshot 3 -> {shot3.relative_to(PROJECT_DIR)}")

            # Switch to Live MCP & Graph tab -> invoke live MCP JSON-RPC tools
            page.get_by_test_id("scenario-btn-auto_ecu").click()
            page.wait_for_timeout(450)
            page.get_by_test_id("tab-mcp").click()
            page.wait_for_timeout(450)
            page.get_by_test_id("mcp-tool-scan_blast_radius").click()
            page.wait_for_timeout(650)
            mcp_out = page.get_by_test_id("mcp-json-output").inner_text()
            assert '"jsonrpc": "2.0"' in mcp_out and '"scan_blast_radius"' in mcp_out
            assert "Teamwork Graph" in page.locator("body").inner_text()

            # Screenshot 4: Live MCP Tool Invoker + Teamwork Graph Triples
            shot4 = SCREENSHOTS_DIR / "04_live_mcp_and_teamwork_graph.png"
            page.screenshot(path=str(shot4))
            print(f"[PASS] Saved Screenshot 4 -> {shot4.relative_to(PROJECT_DIR)}")
            ctx.close()

            # ------------------------------------------------------------------
            # 3. Record 82s Subtitled HD Demo Video (1280x720, 12 FPS, libvpx)
            # ------------------------------------------------------------------
            reset_backend_state()
            vid_ctx = browser.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
            vpage = vid_ctx.new_page()
            attach_error_listeners(vpage)
            vpage.goto(BASE_URL, wait_until="networkidle")
            vpage.wait_for_timeout(800)

            video_path = SUBMISSION_DIR / "blastradius_demo.webm"
            rec = VideoRecorder(vpage, video_path, ffmpeg_bin, fps=FPS)
            print("[INFO] Recording 82s subtitled HD demo video...")

            # Scene 1 (0:00 - 0:11): Hook & ISO 26262 NO-GO radar
            rec.set_subtitle(
                "01 · THE STAKES",
                "Regulated releases fail when Confluence spec drift & Jira blockers hide in silos.",
            )
            rec.capture_for(5.5)
            rec.set_subtitle(
                "02 · LIVE BLAST RADIUS",
                "BlastRadius unifies Jira, Confluence & HIL gates into one 0-100 Release Confidence Graph.",
            )
            rec.capture_for(5.5)

            # Scene 2 (0:11 - 0:24): Interactive StarMap inspection & Spec Drift Diff
            click_starmap_node(vpage, "inc-p1")
            rec.set_subtitle(
                "03 · HISTORIC P1 RADAR",
                "Click any StarMap node to inspect 91% historic P1 failure similarity & risk penalties.",
            )
            rec.capture_for(6.0)
            click_starmap_node(vpage, "spec-iso")
            rec.set_subtitle(
                "04 · CONFLUENCE SPEC DRIFT",
                "ISO 26262-6 Clause 7.4.3 drift: CAN-FD arbitration cut from 4.0ms to 2.5ms without safety sign-off.",
            )
            rec.capture_for(7.0)

            # Scene 3 (0:24 - 0:44): Rovo Autonomous Remediation -> Signed Confluence Readiness Cert
            vpage.get_by_test_id("rovo-remediate-btn").click()
            rec.set_subtitle(
                "05 · ROVO AUTONOMOUS AGENT",
                "One click runs 4 Forge Rovo Actions — auto-creating 3 Jira subtasks & boosting score 38 -> 91.",
            )
            rec.capture_for(9.0)

            vpage.get_by_test_id("issue-cert-btn").click()
            rec.set_subtitle(
                "06 · GO FOR LAUNCH CERTIFICATE",
                "Confidence reaches 94/100 GO FOR LAUNCH with a SHA-256 signed Confluence Readiness Certificate.",
            )
            rec.capture_for(10.5)
            vpage.get_by_test_id("certificate-modal").locator("button").first.click()
            rec.capture_for(1.0)

            # Scene 4 (0:44 - 0:59): Specialized Industries Presets + Jira Issue Glance
            vpage.get_by_test_id("scenario-btn-medtech_pump").click()
            vpage.wait_for_timeout(350)
            vpage.get_by_test_id("tab-issue-glance").click()
            rec.set_subtitle(
                "07 · SPECIALIZED INDUSTRIES",
                "Built-in regulated presets: Automotive ISO 26262, MedTech FDA 21 CFR Part 11 & FinTech PCI-DSS.",
            )
            rec.capture_for(8.0)

            vpage.get_by_test_id("scenario-btn-fintech_ledger").click()
            rec.set_subtitle(
                "08 · ISSUE GLANCE PANEL",
                "Embedded jira:issuePanel surfaces blast radius directly inside every Jira ticket sidebar.",
            )
            rec.capture_for(7.0)

            # Scene 5 (0:59 - 1:14): Live Atlassian MCP Server + Teamwork Graph Triples
            vpage.get_by_test_id("scenario-btn-auto_ecu").click()
            vpage.wait_for_timeout(300)
            vpage.get_by_test_id("tab-mcp").click()
            vpage.wait_for_timeout(300)
            vpage.get_by_test_id("mcp-tool-scan_blast_radius").click()
            rec.set_subtitle(
                "09 · ATLASSIAN MCP + SKILL.MD",
                "Real @modelcontextprotocol/sdk server exposes 4 tools for Claude Code, Cursor & Rovo.",
            )
            rec.capture_for(8.0)

            vpage.get_by_test_id("mcp-tool-detect_spec_drift").click()
            rec.set_subtitle(
                "10 · TEAMWORK GRAPH CONNECTOR",
                "graph:connector streams structured Subject-Predicate-Object compliance triples live.",
            )
            rec.capture_for(7.0)

            # Scene 6 (1:14 - 1:22): Hero Value Wrap-up Card
            vpage.goto(f"{BASE_URL}/?cover=1", wait_until="networkidle")
            vpage.wait_for_timeout(400)
            rec.set_subtitle(
                "11 · BLASTRADIUS FOR CODEGEIST 2026",
                "One Forge Manifest · Rovo Agent · Atlassian MCP · Teamwork Graph · Ship Regulated Code Safely.",
            )
            rec.capture_for(7.5)

            duration_s = rec.finish()
            vid_ctx.close()
            browser.close()

            size_kb = video_path.stat().st_size / 1024.0
            print(
                f"[PASS] Saved subtitled HD demo video -> {video_path.relative_to(PROJECT_DIR)} "
                f"({duration_s:.1f}s, {size_kb:.1f} KB)"
            )
            assert 60.0 <= duration_s <= 110.0, f"Video duration {duration_s:.1f}s outside [60, 110]s window"
            assert size_kb > 300, f"Video file suspiciously small ({size_kb:.1f} KB)"

        assert len(console_errors) == 0, f"Console errors detected: {console_errors}"
        assert len(page_errors) == 0, f"Page errors detected: {page_errors}"
        print("[PASS] Zero console errors and zero uncaught page errors across entire E2E flow!")
        return 0
    finally:
        kill_process_tree(server_proc.pid)
        print("[INFO] Terminated local dev server process tree (port 5180 released).")


if __name__ == "__main__":
    sys.exit(main())
