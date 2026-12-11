import React, { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph3D from "3d-force-graph";
// @ts-ignore - three is bundled with 3d-force-graph
import * as THREE from "three";
import { RotateCw, Maximize2 } from "lucide-react";

interface RepoTreeItem {
  path: string;
  type: "blob" | "tree";
  size: number;
}

interface Repo3DGraphProps {
  repoName: string;
  files: Array<{ name: string; path: string; type: string; size: number }>;
  tree?: RepoTreeItem[];
  onSelectFile?: (filePath: string) => void;
}

interface GraphNode {
  id: string;
  name: string;
  shortLabel: string;
  group: "root" | "dir" | "code" | "config" | "other";
  val: number;
  color: string;
  filePath?: string;
}

interface GraphLink {
  source: string;
  target: string;
}

function getFileGroup(path: string): { group: GraphNode["group"]; color: string } {
  const lower = path.toLowerCase();
  if (/\.(ts|tsx|js|jsx|py|go|rs|java|cpp|c|php)$/.test(lower)) {
    return { group: "code", color: "#38bdf8" };
  }
  if (/\.(json|yml|yaml|toml|env|md|css|scss|html)$/.test(lower)) {
    return { group: "config", color: "#a78bfa" };
  }
  return { group: "other", color: "#fbbf24" };
}

function createTextSprite(text: string, color: string, isRoot = false) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Object3D();

  const fontSize = isRoot ? 30 : 22;
  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const textWidth = Math.ceil(ctx.measureText(text).width);
  const padX = 18;
  const padY = 10;
  canvas.width = Math.min(512, textWidth + padX * 2);
  canvas.height = fontSize + padY * 2;

  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = "rgba(9, 12, 22, 0.82)";
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  const r = 10;
  const w = canvas.width - 2;
  const h = canvas.height - 2;
  ctx.beginPath();
  ctx.moveTo(r + 1, 1);
  ctx.lineTo(w - r, 1);
  ctx.quadraticCurveTo(w, 1, w, r + 1);
  ctx.lineTo(w, h - r);
  ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r + 1, h);
  ctx.quadraticCurveTo(1, h, 1, h - r);
  ctx.lineTo(1, r + 1);
  ctx.quadraticCurveTo(1, 1, r + 1, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1, canvas.width - padX);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  const scale = isRoot ? 0.14 : 0.1;
  sprite.scale.set(canvas.width * scale, canvas.height * scale, 1);
  sprite.position.set(0, isRoot ? 14 : 9, 0);
  return sprite;
}

export const Repo3DGraph: React.FC<Repo3DGraphProps> = ({
  repoName,
  files,
  tree,
  onSelectFile,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef<any>(null);
  const [autoRotate, setAutoRotate] = useState(true);

  const graphData = useMemo(() => {
    const nodes: GraphNode[] = [
      {
        id: "__root__",
        name: `📦 ${repoName}`,
        shortLabel: repoName.split("/").pop() || repoName,
        group: "root",
        val: 24,
        color: "#3b82f6",
      },
    ];
    const links: GraphLink[] = [];
    const seen = new Set<string>(["__root__"]);

    const items = (
      tree && tree.length > 0
        ? tree
        : files.map((f) => ({
            path: f.path,
            type: (f.type === "dir" ? "tree" : "blob") as "blob" | "tree",
            size: f.size,
          }))
    ).slice(0, 95);

    for (const item of items) {
      const parts = item.path.split("/");
      let parentId = "__root__";

      for (let i = 0; i < parts.length; i++) {
        const currentPath = parts.slice(0, i + 1).join("/");
        const isLast = i === parts.length - 1;
        const isDir = !isLast || item.type === "tree";

        if (!seen.has(currentPath)) {
          seen.add(currentPath);
          if (isDir) {
            nodes.push({
              id: currentPath,
              name: `📁 ${parts[i]}`,
              shortLabel: parts[i],
              group: "dir",
              val: Math.max(7, 14 - i * 2),
              color: "#10b981",
            });
          } else {
            const { group, color } = getFileGroup(currentPath);
            nodes.push({
              id: currentPath,
              name: `📄 ${parts[i]}`,
              shortLabel: parts[i],
              group,
              val: 4.5,
              color,
              filePath: currentPath,
            });
          }
          links.push({ source: parentId, target: currentPath });
        }
        parentId = currentPath;
      }
    }

    return { nodes, links };
  }, [repoName, files, tree]);

  useEffect(() => {
    if (!containerRef.current) return;
    const el = containerRef.current;
    el.innerHTML = "";

    const Graph = (ForceGraph3D as any)()(el)
      .graphData(graphData)
      .backgroundColor("#06080f")
      .showNavInfo(false)
      .width(el.clientWidth || 900)
      .height(el.clientHeight || 520)
      .nodeLabel((node: any) => `${node.name}${node.filePath ? ` (${node.filePath})` : ""}`)
      .nodeColor((node: any) => node.color)
      .nodeVal((node: any) => node.val)
      .nodeOpacity(0.95)
      .nodeResolution(16)
      .nodeThreeObjectExtend(true)
      .nodeThreeObject((node: any) => createTextSprite(node.shortLabel || node.name, node.color, node.group === "root"))
      .linkColor(() => "rgba(148, 163, 184, 0.35)")
      .linkWidth(1.4)
      .linkDirectionalParticles(2)
      .linkDirectionalParticleSpeed(0.005)
      .linkDirectionalParticleWidth(2)
      .linkDirectionalParticleColor(() => "#38bdf8")
      .onNodeClick((node: any) => {
        if (node?.filePath && onSelectFile) {
          onSelectFile(node.filePath);
        } else if (Graph && node) {
          const distance = 110;
          const distRatio = 1 + distance / Math.hypot(node.x || 1, node.y || 1, node.z || 1);
          Graph.cameraPosition(
            { x: (node.x || 0) * distRatio, y: (node.y || 0) * distRatio, z: (node.z || 0) * distRatio },
            node,
            900
          );
        }
      });

    Graph.d3Force("charge")?.strength(-190);
    Graph.d3Force("link")?.distance(48);

    const controls = Graph.controls?.();
    if (controls) {
      controls.autoRotate = autoRotate;
      controls.autoRotateSpeed = 0.65;
    }

    graphRef.current = Graph;

    const handleResize = () => {
      if (containerRef.current && graphRef.current) {
        graphRef.current.width(containerRef.current.clientWidth || 900);
        graphRef.current.height(containerRef.current.clientHeight || 520);
      }
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      try {
        Graph._destructor?.();
      } catch {}
      graphRef.current = null;
    };
  }, [graphData, onSelectFile]);

  useEffect(() => {
    const controls = graphRef.current?.controls?.();
    if (controls) {
      controls.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  return (
    <div className="relative w-full h-[66vh] min-h-[460px] rounded-2xl border border-neutral-800 bg-[#06080f] overflow-hidden">
      {/* Top Floating Controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2" dir="rtl">
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold border backdrop-blur-md flex items-center gap-1.5 cursor-pointer transition-colors ${
            autoRotate
              ? "bg-blue-500/20 border-blue-500/40 text-blue-200"
              : "bg-neutral-900/80 border-neutral-700 text-neutral-300"
          }`}
        >
          <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? "animate-spin" : ""}`} style={{ animationDuration: "6s" }} />
          <span>{autoRotate ? "دوران 3D تلقائي" : "إيقاف الدوران"}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            graphRef.current?.zoomToFit?.(600, 45);
          }}
          className="px-3 py-1.5 rounded-xl text-xs font-bold border bg-neutral-900/80 border-neutral-700 hover:border-neutral-500 text-neutral-200 backdrop-blur-md flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>توسيط المشهد</span>
        </button>
      </div>

      {/* Legend */}
      <div
        className="absolute bottom-3 right-3 z-10 px-3 py-2 rounded-xl bg-neutral-950/85 border border-neutral-800 backdrop-blur-md flex flex-wrap items-center gap-3 text-[11px] text-neutral-300"
        dir="rtl"
      >
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> المستودع
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> مجلدات
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> ملفات برمجية
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-400" /> إعدادات ووثائق
        </span>
      </div>

      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
    </div>
  );
};
