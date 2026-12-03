import { useEffect, useRef } from 'react';
import type { ComputedBlastReport, NodeKind, RiskSeverity } from '../../shared/types.ts';

type BlastStarMapProps = {
  report: ComputedBlastReport;
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  compact?: boolean;
  hideLegend?: boolean;
};

type NodeScreenPos = {
  id: string;
  x: number;
  y: number;
  r: number;
};

function severityColor(sev: RiskSeverity): string {
  if (sev === 'critical') return '#f43f5e';
  if (sev === 'warning') return '#f59e0b';
  return '#10b981';
}

function kindGlyph(kind: NodeKind): string {
  switch (kind) {
    case 'release':
      return '🚀';
    case 'confluence_spec':
      return '📜';
    case 'jira_issue':
      return '🧩';
    case 'incident_p1':
      return '🔥';
    case 'compliance_gate':
      return '🛡️';
  }
}

function compactEdgeLabel(label: string): string {
  return label
    .replace('Spec Drift', 'Drift')
    .replace('Blocks Release', 'Blocks')
    .replace('Blocks Cutover', 'Blocks')
    .replace('Fingerprint', 'Match')
    .replace('Downstream ', '')
    .replace('PCI Runbook Drift', 'Runbook Drift')
    .replace('DHF Spec Drift', 'DHF Drift')
    .replace('Deadlock Match', 'Deadlock');
}

export function BlastStarMap({
  report,
  selectedNodeId,
  onSelectNode,
  compact = false,
  hideLegend = false,
}: BlastStarMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const positionsRef = useRef<NodeScreenPos[]>([]);
  const propsRef = useRef({ report, selectedNodeId, compact, hideLegend });
  propsRef.current = { report, selectedNodeId, compact, hideLegend };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const draw = (now: number) => {
      const width = Math.max(260, container.clientWidth);
      const height = Math.max(220, container.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const t = now / 1000;
      const {
        report: rep,
        selectedNodeId: selId,
        compact: isCompact,
        hideLegend: noLegend,
      } = propsRef.current;

      const cx = width * 0.5;
      const cy = isCompact ? height * 0.45 : noLegend ? height * 0.46 : height * 0.43;
      const minDim = Math.min(width, height);
      const ring1 = minDim * (isCompact ? 0.28 : 0.255);
      const ring2 = minDim * (isCompact ? 0.41 : 0.37);

      // 1. Deep Obsidian Radar Backdrop
      const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, Math.max(width, height) * 0.68);
      bg.addColorStop(0, '#0f1b33');
      bg.addColorStop(0.62, '#080e1d');
      bg.addColorStop(1, '#050811');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle tactical crosshair grid
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.055)';
      ctx.lineWidth = 1;
      for (let gx = (width % 40) / 2; gx < width; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = (height % 40) / 2; gy < height; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Concentric Blast-Radius Radar Rings + Sweeping Scan Cone
      const centerHealthy = rep.verdict === 'GO FOR LAUNCH';
      const scanColor = centerHealthy ? '16, 185, 129' : '244, 63, 94';

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.55);
      const sweepGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, ring2 * 1.08);
      sweepGrad.addColorStop(0, `rgba(${scanColor}, 0.14)`);
      sweepGrad.addColorStop(1, `rgba(${scanColor}, 0)`);
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, ring2 * 1.08, 0, 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      [ring1, ring2].forEach((rad, i) => {
        ctx.save();
        ctx.strokeStyle =
          i === 0 ? `rgba(${scanColor}, 0.25)` : 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash(i === 0 ? [5, 5] : [2, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Compute node coordinates
      const nodeMap = new Map<string, NodeScreenPos & { severity: RiskSeverity }>();
      const computedPositions: NodeScreenPos[] = [];
      for (const node of rep.effectiveNodes) {
        const rad = node.ring === 0 ? 0 : node.ring === 1 ? ring1 : ring2;
        const angleRad = (node.angleDeg * Math.PI) / 180;
        const nx = cx + Math.cos(angleRad) * rad;
        const ny = cy + Math.sin(angleRad) * rad;
        const nr = node.ring === 0 ? (isCompact ? 24 : 30) : isCompact ? 18 : 22;
        const pos = { id: node.id, x: nx, y: ny, r: nr };
        computedPositions.push(pos);
        nodeMap.set(node.id, { ...pos, severity: node.currentSeverity });
      }
      positionsRef.current = computedPositions;

      // Publish hitboxes on canvas DOM for automated tests
      const mapObj: Record<string, { x: number; y: number }> = {};
      for (const p of computedPositions) {
        mapObj[p.id] = { x: Math.round(p.x), y: Math.round(p.y) };
      }
      canvas.dataset['nodes'] = JSON.stringify(mapObj);

      // 3. Animated Energy Dependency Edges
      for (let idx = 0; idx < rep.scenario.edges.length; idx++) {
        const edge = rep.scenario.edges[idx]!;
        const pFrom = nodeMap.get(edge.from);
        const pTo = nodeMap.get(edge.to);
        if (!pFrom || !pTo) continue;

        const isMitigatedEdge = pFrom.severity === 'healthy' && pTo.severity === 'healthy';
        const isCritEdge =
          !isMitigatedEdge &&
          (edge.critical || pFrom.severity === 'critical' || pTo.severity === 'critical');
        const edgeColor = isMitigatedEdge ? '#10b981' : isCritEdge ? '#f43f5e' : '#38bdf8';

        const dx = pTo.x - pFrom.x;
        const dy = pTo.y - pFrom.y;
        const mx = (pFrom.x + pTo.x) * 0.5 + dy * 0.1;
        const my = (pFrom.y + pTo.y) * 0.5 - dx * 0.1;

        ctx.save();
        ctx.strokeStyle = isMitigatedEdge
          ? 'rgba(16, 185, 129, 0.44)'
          : isCritEdge
            ? 'rgba(244, 63, 94, 0.54)'
            : 'rgba(56, 189, 248, 0.36)';
        ctx.lineWidth = isCritEdge ? 2.3 : 1.6;
        ctx.beginPath();
        ctx.moveTo(pFrom.x, pFrom.y);
        ctx.quadraticCurveTo(mx, my, pTo.x, pTo.y);
        ctx.stroke();

        // Moving glowing telemetry pulse packet along curve
        const prog = (t * (isCritEdge ? 0.65 : 0.42) + idx * 0.23) % 1;
        const inv = 1 - prog;
        const px = inv * inv * pFrom.x + 2 * inv * prog * mx + prog * prog * pTo.x;
        const py = inv * inv * pFrom.y + 2 * inv * prog * my + prog * prog * pTo.y;

        ctx.fillStyle = edgeColor;
        ctx.shadowColor = edgeColor;
        ctx.shadowBlur = 11;
        ctx.beginPath();
        ctx.arc(px, py, isCritEdge ? 4.0 : 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Crisp edge relation pill positioned neatly away from center node labels
        const edgeDist = Math.hypot(dx, dy);
        if (!isCompact && edgeDist > 118) {
          const u = 0.53;
          const iu = 1 - u;
          let lx = iu * iu * pFrom.x + 2 * iu * u * mx + u * u * pTo.x;
          let ly = iu * iu * pFrom.y + 2 * iu * u * my + u * u * pTo.y;
          // Push label away from center label zone if near the lower half of center node
          if (Math.abs(lx - cx) < 64 && ly > cy + 12 && ly < cy + 72) {
            lx += lx >= cx ? 38 : -38;
          }
          const txt = isMitigatedEdge ? 'Mitigated ✓' : compactEdgeLabel(edge.label);
          ctx.font = '700 9px Inter, system-ui, sans-serif';
          const tw = ctx.measureText(txt).width + 12;
          ctx.fillStyle = 'rgba(6, 10, 19, 0.90)';
          ctx.beginPath();
          ctx.roundRect(lx - tw * 0.5, ly - 8, tw, 16, 8);
          ctx.fill();
          ctx.strokeStyle = isMitigatedEdge
            ? 'rgba(16, 185, 129, 0.45)'
            : isCritEdge
              ? 'rgba(244, 63, 94, 0.35)'
              : 'rgba(148, 163, 184, 0.25)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = isMitigatedEdge ? '#6ee7b7' : isCritEdge ? '#fda4af' : '#bae6fd';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(txt, lx, ly + 0.5);
        }
        ctx.restore();
      }

      // 4. Interactive Context Graph Nodes (drawn after edges so node pills always sit cleanly on top)
      for (const node of rep.effectiveNodes) {
        const pos = nodeMap.get(node.id);
        if (!pos) continue;
        const color = severityColor(node.currentSeverity);
        const isSelected = node.id === selId;
        const pulse =
          1 + Math.sin(t * 3.5 + node.angleDeg) * (node.currentSeverity === 'critical' ? 0.14 : 0.06);

        ctx.save();
        // Outer danger/healthy aura
        const aura = ctx.createRadialGradient(
          pos.x,
          pos.y,
          pos.r * 0.5,
          pos.x,
          pos.y,
          pos.r * 2.0 * pulse
        );
        aura.addColorStop(0, `${color}55`);
        aura.addColorStop(1, `${color}00`);
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, pos.r * 2.0 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Selected orbit ring
        if (isSelected) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, pos.r + 6, t, t + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Core node disc
        ctx.fillStyle = '#0d172a';
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, pos.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = node.ring === 0 ? 3.0 : 2.3;
        ctx.stroke();

        // Emoji icon centered inside node
        ctx.font = `${node.ring === 0 ? (isCompact ? 17 : 20) : isCompact ? 13 : 15}px Segoe UI Emoji, Apple Color Emoji, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(kindGlyph(node.kind), pos.x, pos.y + 1);

        // Key + Status Pill below node
        const keyLabel = node.key;
        ctx.font = `800 ${isCompact ? 9.5 : 10}px Inter, system-ui, sans-serif`;
        const kw = Math.max(ctx.measureText(keyLabel).width + 14, 58);
        const py = pos.y + pos.r + 6;
        ctx.fillStyle = isSelected ? '#0284c7' : 'rgba(11, 19, 36, 0.95)';
        ctx.beginPath();
        ctx.roundRect(pos.x - kw * 0.5, py, kw, 18, 9);
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#7dd3fc' : `${color}88`;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(keyLabel, pos.x, py + 9.5);

        if (!isCompact) {
          ctx.font = '600 9px Inter, system-ui, sans-serif';
          ctx.fillStyle = node.isMitigated ? '#6ee7b7' : '#cbd5e1';
          ctx.fillText(node.currentStatus, pos.x, py + 26);
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    for (const p of positionsRef.current) {
      if (Math.hypot(x - p.x, y - p.y) <= p.r + 14) {
        onSelectNode(p.id);
        return;
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[240px] overflow-hidden rounded-2xl border border-slate-800/90 shadow-2xl bg-[#050811]"
    >
      <canvas
        ref={canvasRef}
        data-testid="blast-starmap"
        onClick={handleClick}
        className="absolute inset-0 block w-full h-full cursor-pointer"
      />
      {!compact && !hideLegend && (
        <div className="pointer-events-none absolute bottom-2.5 left-3 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
          <span className="px-2 py-0.5 rounded-lg bg-slate-950/90 border border-rose-500/35 text-rose-300">
            ● Critical Risk / Spec Drift
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-950/90 border border-amber-500/35 text-amber-300">
            ● Downstream Gate
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-950/90 border border-emerald-500/35 text-emerald-300">
            ● Rovo Verified Green
          </span>
        </div>
      )}
    </div>
  );
}
