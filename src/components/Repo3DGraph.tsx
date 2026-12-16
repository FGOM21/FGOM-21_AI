import React, { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph3D from "3d-force-graph";
// @ts-ignore - three is bundled with 3d-force-graph
import * as THREE from "three";
import {
  RotateCw,
  Crosshair,
  Minimize2,
  Expand,
  X,
  Copy,
  Check,
  FileCode,
  Folder,
  Package,
  ExternalLink,
  Search,
  Loader2,
  Layers,
  Code2,
  Sparkles,
  FileText,
  ArrowUpRight,
} from "lucide-react";

interface RepoTreeItem {
  path: string;
  type: "blob" | "tree";
  size: number;
}

interface Repo3DGraphProps {
  repoName: string;
  owner?: string;
  repo?: string;
  branch?: string;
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
  size: number;
  depth: number;
  x?: number;
  y?: number;
  z?: number;
}

interface GraphLink {
  source: string;
  target: string;
}

interface CodeInsights {
  language: string;
  roleAr: string;
  totalLines: number;
  codeLines: number;
  importsCount: number;
  exportsCount: number;
  functionsCount: number;
  importsList: string[];
  exportsList: string[];
}

function getFileGroup(path: string): { group: GraphNode["group"]; color: string } {
  const lower = path.toLowerCase();
  if (/\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|cpp|c|php|rb|swift|kt)$/.test(lower)) {
    return { group: "code", color: "#38bdf8" };
  }
  if (/\.(json|yml|yaml|toml|env|md|css|scss|html|xml|dockerfile|sh)$/.test(lower) || lower.endsWith("dockerfile")) {
    return { group: "config", color: "#a78bfa" };
  }
  return { group: "other", color: "#fbbf24" };
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function detectLanguageAndRole(filePath: string): { language: string; roleAr: string } {
  const lower = filePath.toLowerCase();
  const base = lower.split("/").pop() || lower;
  if (base === "package.json") return { language: "JSON", roleAr: "ملف الحزم والسكربتات الرئيسي للمشروع" };
  if (base.includes("dockerfile")) return { language: "Docker", roleAr: "ملف بناء حاوية التشغيل (Docker)" };
  if (base.endsWith(".tsx")) return { language: "TypeScript React", roleAr: "مكوّن واجهة مستخدم تفاعلي (React Component)" };
  if (base.endsWith(".jsx")) return { language: "JavaScript React", roleAr: "مكوّن واجهة مستخدم (React JSX)" };
  if (base.endsWith(".ts")) {
    if (lower.includes("server") || lower.includes("api")) return { language: "TypeScript", roleAr: "منطق الخادم والواجهات البرمجية (Backend / API)" };
    if (lower.includes("type")) return { language: "TypeScript", roleAr: "تعريفات الأنواع والواجهات البرمجية (Types)" };
    return { language: "TypeScript", roleAr: "وحدة برمجية TypeScript" };
  }
  if (base.endsWith(".js") || base.endsWith(".mjs") || base.endsWith(".cjs")) return { language: "JavaScript", roleAr: "ملف منطق برمجي JavaScript" };
  if (base.endsWith(".py")) return { language: "Python", roleAr: "ملف برمجي Python" };
  if (base.endsWith(".css") || base.endsWith(".scss")) return { language: "CSS", roleAr: "ملف تنسيقات وتصميم الواجهة" };
  if (base.endsWith(".html")) return { language: "HTML", roleAr: "هيكل صفحة الويب الرئيسية" };
  if (base.endsWith(".json")) return { language: "JSON", roleAr: "ملف إعدادات أو بيانات مهيكلة JSON" };
  if (base.endsWith(".yml") || base.endsWith(".yaml")) return { language: "YAML", roleAr: "ملف تهيئة استضافة أو CI/CD" };
  if (base.endsWith(".md")) return { language: "Markdown", roleAr: "ملف توثيق وشرح للمشروع" };
  if (base.endsWith(".sh")) return { language: "Shell Script", roleAr: "سكربت تشغيل وإعداد الخادم" };
  if (/\.(png|jpg|jpeg|webp|gif|svg|ico)$/.test(base)) return { language: "Image Asset", roleAr: "أصل بصري / صورة ضمن المشروع" };
  return { language: "File", roleAr: "ملف ضمن بنية المستودع" };
}

function analyzeCodeContent(filePath: string, content: string): CodeInsights {
  const { language, roleAr } = detectLanguageAndRole(filePath);
  const lines = content.split(/\r?\n/);
  const codeLines = lines.filter((l) => l.trim().length > 0 && !l.trim().startsWith("//")).length;

  const importsList: string[] = [];
  const importRe = /(?:import\s+[\s\S]*?from\s+["']([^"']+)["']|require\(\s*["']([^"']+)["']\s*\))/g;
  let im: RegExpExecArray | null;
  while ((im = importRe.exec(content)) !== null && importsList.length < 10) {
    const mod = im[1] || im[2];
    if (mod && !importsList.includes(mod)) importsList.push(mod);
  }

  const exportsList: string[] = [];
  const exportRe = /export\s+(?:default\s+)?(?:async\s+)?(?:function|const|class|interface|type)\s+([A-Za-z0-9_$]+)/g;
  let em: RegExpExecArray | null;
  while ((em = exportRe.exec(content)) !== null && exportsList.length < 10) {
    if (em[1] && !exportsList.includes(em[1])) exportsList.push(em[1]);
  }

  const fnMatches =
    content.match(/(?:function\s+[A-Za-z0-9_$]+|const\s+[A-Za-z0-9_$]+\s*=\s*(?:async\s*)?\([^)]*\)\s*=>|def\s+[A-Za-z0-9_]+\s*\()/g) || [];

  return {
    language,
    roleAr,
    totalLines: lines.length,
    codeLines,
    importsCount: importsList.length,
    exportsCount: exportsList.length,
    functionsCount: fnMatches.length,
    importsList,
    exportsList,
  };
}

// Shared radial glow texture for cinematic holographic auras
let cachedGlowTexture: THREE.Texture | null = null;
function getGlowTexture(): THREE.Texture {
  if (cachedGlowTexture) return cachedGlowTexture;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    grad.addColorStop(0.25, "rgba(255, 255, 255, 0.45)");
    grad.addColorStop(0.6, "rgba(255, 255, 255, 0.12)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedGlowTexture = tex;
  return tex;
}

function createHolographicNodeObject(node: GraphNode) {
  const group = new THREE.Group();
  const isRoot = node.group === "root";
  const isDir = node.group === "dir";
  const isConfig = node.group === "config";

  const baseColor = new THREE.Color(node.color);
  const material = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: baseColor,
    emissiveIntensity: isRoot ? 0.55 : isDir ? 0.4 : 0.35,
    metalness: 0.4,
    roughness: 0.22,
  });

  let mesh: THREE.Mesh;
  if (isRoot) {
    // Glowing 3D Crystal Core + Dual Orbital Rings
    mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(10.5, 1), material);
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(15.5, 0.45, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 })
    );
    ring1.rotation.x = Math.PI / 2.6;
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(19, 0.3, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.45 })
    );
    ring2.rotation.x = -Math.PI / 3.2;
    ring2.rotation.y = Math.PI / 4;
    group.add(ring1, ring2);
  } else if (isDir) {
    // Glowing 3D Octahedron + Emerald Halo Ring
    const radius = Math.max(5.2, Math.min(8, 7.6 - node.depth * 0.6));
    mesh = new THREE.Mesh(new THREE.OctahedronGeometry(radius, 0), material);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.48, 0.28, 10, 48),
      new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0.55 })
    );
    ring.rotation.x = Math.PI / 2.2;
    group.add(ring);
  } else if (isConfig) {
    // Sleek 3D Isometric Cube for Config / Docs
    mesh = new THREE.Mesh(new THREE.BoxGeometry(6.6, 6.6, 6.6), material);
    mesh.rotation.set(0.45, 0.65, 0.2);
  } else {
    // Metallic Glowing Sphere for Code & Assets
    mesh = new THREE.Mesh(new THREE.SphereGeometry(4.8, 22, 22), material);
  }
  group.add(mesh);

  // Soft Volumetric Glow Aura Sprite
  const glowMat = new THREE.SpriteMaterial({
    map: getGlowTexture(),
    color: baseColor,
    transparent: true,
    opacity: isRoot ? 0.68 : isDir ? 0.46 : 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSprite = new THREE.Sprite(glowMat);
  const glowScale = isRoot ? 46 : isDir ? 28 : 19;
  glowSprite.scale.set(glowScale, glowScale, 1);
  group.add(glowSprite);

  // Crisp High-DPI Label Floating Above the 3D Mesh
  const labelSprite = createTextSprite(node.shortLabel || node.name, node.color, isRoot, false);
  labelSprite.position.set(0, isRoot ? 21 : isDir ? 13 : 10, 0);
  group.add(labelSprite);

  return group;
}

function createTextSprite(text: string, color: string, isRoot = false, isSelected = false) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Object3D();

  const label = text.length > 26 ? `${text.slice(0, 24)}…` : text;
  const fontSize = isRoot ? 34 : isSelected ? 28 : 22;
  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const textWidth = Math.ceil(ctx.measureText(label).width);
  const padX = 22;
  const padY = 12;
  canvas.width = Math.min(540, textWidth + padX * 2);
  canvas.height = fontSize + padY * 2;

  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = isSelected ? "rgba(16, 185, 129, 0.28)" : "rgba(8, 12, 24, 0.88)";
  ctx.strokeStyle = isSelected ? "#34d399" : color;
  ctx.lineWidth = isSelected ? 3.5 : 2;
  const r = 12;
  const w = canvas.width - 4;
  const h = canvas.height - 4;
  ctx.beginPath();
  ctx.moveTo(r + 2, 2);
  ctx.lineTo(w - r, 2);
  ctx.quadraticCurveTo(w, 2, w, r + 2);
  ctx.lineTo(w, h - r);
  ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r + 2, h);
  ctx.quadraticCurveTo(2, h, 2, h - r);
  ctx.lineTo(2, r + 2);
  ctx.quadraticCurveTo(2, 2, r + 2, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isSelected ? "#ffffff" : "#f1f5f9";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 1, canvas.width - padX);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  const scale = isRoot ? 0.145 : isSelected ? 0.125 : 0.1;
  sprite.scale.set(canvas.width * scale, canvas.height * scale, 1);
  sprite.position.set(0, isRoot ? 15 : 10, 0);
  return sprite;
}

export const Repo3DGraph: React.FC<Repo3DGraphProps> = ({
  repoName,
  owner,
  repo,
  branch = "main",
  files,
  tree,
  onSelectFile,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef<any>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [layoutMode, setLayoutMode] = useState<"td" | "radialout">("td");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [fileCode, setFileCode] = useState<string>("");
  const [isLoadingCode, setIsLoadingCode] = useState(false);
  const [codeError, setCodeError] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState(false);

  const resolvedOwner = owner || repoName.split("/")[0] || "";
  const resolvedRepo = repo || repoName.split("/")[1] || repoName;

  const graphData = useMemo(() => {
    const nodes: GraphNode[] = [
      {
        id: "__root__",
        name: repoName,
        shortLabel: repoName.split("/").pop() || repoName,
        group: "root",
        val: 26,
        color: "#3b82f6",
        size: 0,
        depth: 0,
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
    ).slice(0, 110);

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
              name: parts[i],
              shortLabel: parts[i],
              group: "dir",
              val: Math.max(8, 15 - i * 2),
              color: "#10b981",
              size: 0,
              depth: i + 1,
            });
          } else {
            const { group, color } = getFileGroup(currentPath);
            nodes.push({
              id: currentPath,
              name: parts[i],
              shortLabel: parts[i],
              group,
              val: 5.5,
              color,
              filePath: currentPath,
              size: item.size || 0,
              depth: i + 1,
            });
          }
          links.push({ source: parentId, target: currentPath });
        }
        parentId = currentPath;
      }
    }

    return { nodes, links };
  }, [repoName, files, tree]);

  const flyCameraToNode = (node: GraphNode) => {
    const Graph = graphRef.current;
    if (!Graph || node.x === undefined || node.y === undefined || node.z === undefined) return;
    const distance = 115;
    const mag = Math.hypot(node.x, node.y, node.z) || 1;
    const distRatio = 1 + distance / mag;
    Graph.cameraPosition(
      { x: node.x * distRatio, y: node.y * distRatio + 18, z: node.z * distRatio },
      { x: node.x, y: node.y, z: node.z },
      850
    );
  };

  const handleInspectNode = async (node: GraphNode) => {
    setSelectedNode(node);
    setAutoRotate(false);
    setCodeError("");
    setFileCode("");
    setCopiedCode(false);
    flyCameraToNode(node);

    if (node.filePath && resolvedOwner && resolvedRepo) {
      setIsLoadingCode(true);
      try {
        const res = await fetch("/api/github/file", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            owner: resolvedOwner,
            repo: resolvedRepo,
            path: node.filePath,
            branch,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "تعذّر تحميل محتوى الملف");
        setFileCode(typeof data.content === "string" ? data.content : "");
      } catch (err: any) {
        setCodeError(err.message || "تعذّر قراءة كود هذا الملف");
      } finally {
        setIsLoadingCode(false);
      }
    }
  };

  useEffect(() => {
    if (!containerRef.current) return;
    const el = containerRef.current;
    el.innerHTML = "";

    const Graph = (ForceGraph3D as any)()(el)
      .graphData(graphData)
      .dagMode(layoutMode)
      .dagLevelDistance(layoutMode === "td" ? 98 : 88)
      .backgroundColor("#040711")
      .showNavInfo(false)
      .width(el.clientWidth || 920)
      .height(el.clientHeight || 560)
      .nodeLabel((node: any) => `${node.group === "dir" ? "📁" : node.group === "root" ? "📦" : "📄"} ${node.id === "__root__" ? node.name : node.id}`)
      .nodeThreeObjectExtend(false)
      .nodeThreeObject((node: any) => createHolographicNodeObject(node as GraphNode))
      .linkCurvature(0.16)
      .linkColor((link: any) => {
        const targetColor = link?.target?.color;
        return targetColor ? `${targetColor}88` : "rgba(148, 163, 184, 0.45)";
      })
      .linkWidth(1.8)
      .linkDirectionalParticles(3)
      .linkDirectionalParticleSpeed(0.0042)
      .linkDirectionalParticleWidth(2.6)
      .linkDirectionalParticleColor((link: any) => link?.target?.color || "#34d399")
      .onNodeHover((node: any) => {
        el.style.cursor = node ? "pointer" : "grab";
        setHoveredNode(node || null);
      })
      .onNodeClick((node: any) => {
        if (node) {
          void handleInspectNode(node as GraphNode);
        }
      });

    // Strong anti-overlap spacing so sibling files & labels never clump together
    Graph.d3Force("charge")?.strength(layoutMode === "td" ? -380 : -320);
    Graph.d3Force("link")?.distance(72);

    // Cinematic 3D Studio Lighting + Deep Space Starfield + Spatial Cyber Grid
    try {
      const scene = Graph.scene?.();
      if (scene) {
        scene.fog = new THREE.FogExp2(0x040711, 0.00055);

        const ambientLight = new THREE.AmbientLight(0xcbd5e1, 0.9);
        const keyLight = new THREE.PointLight(0x38bdf8, 2.2, 1600);
        keyLight.position.set(260, 320, 260);
        const rimLight = new THREE.PointLight(0x10b981, 2.0, 1600);
        rimLight.position.set(-280, -140, -240);
        scene.add(ambientLight, keyLight, rimLight);

        // 750 subtle 3D starfield particles for deep cinematic parallax
        const starCount = 750;
        const starPositions = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
          starPositions[i * 3] = (Math.random() - 0.5) * 2200;
          starPositions[i * 3 + 1] = (Math.random() - 0.5) * 1600;
          starPositions[i * 3 + 2] = (Math.random() - 0.5) * 2200;
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
        const starMat = new THREE.PointsMaterial({
          color: 0x94a3b8,
          size: 2.2,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        });
        scene.add(new THREE.Points(starGeo, starMat));

        // Futuristic 3D spatial grid floor
        const grid = new THREE.GridHelper(1400, 42, 0x10b981, 0x1e293b);
        grid.position.y = -260;
        const mats = Array.isArray(grid.material) ? grid.material : [grid.material];
        mats.forEach((m: any) => {
          m.transparent = true;
          m.opacity = 0.2;
        });
        scene.add(grid);
      }
    } catch {}

    const controls = Graph.controls?.();
    if (controls) {
      controls.autoRotate = autoRotate;
      controls.autoRotateSpeed = 0.5;
    }

    graphRef.current = Graph;

    // Auto-center cleanly after initial DAG layout settles
    const fitTimer = setTimeout(() => {
      try {
        Graph.zoomToFit?.(700, 60);
      } catch {}
    }, 650);

    const handleResize = () => {
      if (containerRef.current && graphRef.current) {
        graphRef.current.width(containerRef.current.clientWidth || 920);
        graphRef.current.height(containerRef.current.clientHeight || 560);
      }
    };
    window.addEventListener("resize", handleResize);

    return () => {
      clearTimeout(fitTimer);
      window.removeEventListener("resize", handleResize);
      try {
        Graph._destructor?.();
      } catch {}
      graphRef.current = null;
    };
  }, [graphData, layoutMode]);

  useEffect(() => {
    const controls = graphRef.current?.controls?.();
    if (controls) {
      controls.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Resize WebGL canvas cleanly whenever entering or exiting Fullscreen mode
  useEffect(() => {
    const timer = setTimeout(() => {
      if (containerRef.current && graphRef.current) {
        graphRef.current.width(containerRef.current.clientWidth || window.innerWidth);
        graphRef.current.height(containerRef.current.clientHeight || window.innerHeight);
        graphRef.current.zoomToFit?.(550, 65);
      }
    }, 60);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return graphData.nodes
      .filter((n) => n.id !== "__root__" && (n.name.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [searchQuery, graphData.nodes]);

  const selectedFolderChildren = useMemo(() => {
    if (!selectedNode || (selectedNode.group !== "dir" && selectedNode.group !== "root")) return [];
    const prefix = selectedNode.id === "__root__" ? "" : `${selectedNode.id}/`;
    return graphData.nodes.filter((n) => {
      if (n.id === "__root__" || n.id === selectedNode.id) return false;
      if (!prefix) return n.depth === 1;
      return n.id.startsWith(prefix) && n.depth === selectedNode.depth + 1;
    });
  }, [selectedNode, graphData.nodes]);

  const selectedFolderDescendantFiles = useMemo(() => {
    if (!selectedNode || (selectedNode.group !== "dir" && selectedNode.group !== "root")) return [];
    const prefix = selectedNode.id === "__root__" ? "" : `${selectedNode.id}/`;
    return graphData.nodes.filter((n) => Boolean(n.filePath) && (!prefix || n.id.startsWith(prefix)));
  }, [selectedNode, graphData.nodes]);

  const codeInsights = useMemo(() => {
    if (!selectedNode?.filePath || !fileCode) return null;
    return analyzeCodeContent(selectedNode.filePath, fileCode);
  }, [selectedNode, fileCode]);

  const handleCopyCode = async () => {
    if (!fileCode) return;
    try {
      await navigator.clipboard.writeText(fileCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {}
  };

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-[100] w-screen h-screen bg-[#050811] overflow-hidden"
          : "relative w-full h-[72vh] min-h-[540px] rounded-2xl border border-neutral-800 bg-[#050811] overflow-hidden shadow-2xl"
      }
    >
      {/* Unified Sleek Glassmorphic Top Toolbar & Search */}
      <div
        className="absolute top-3.5 inset-x-3.5 z-20 flex flex-wrap items-center justify-between gap-2.5 pointer-events-none"
        dir="rtl"
      >
        <div className="pointer-events-auto inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-neutral-950/80 border border-white/10 backdrop-blur-xl shadow-2xl shadow-black/60">
          {/* Layout Mode Segment */}
          <button
            type="button"
            onClick={() => setLayoutMode("td")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center gap-1.5 ${
              layoutMode === "td"
                ? "bg-emerald-500/20 text-emerald-300 shadow-inner shadow-emerald-500/10"
                : "text-neutral-400 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>شجرة مرتبة</span>
          </button>

          <button
            type="button"
            onClick={() => setLayoutMode("radialout")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center gap-1.5 ${
              layoutMode === "radialout"
                ? "bg-purple-500/20 text-purple-200 shadow-inner shadow-purple-500/10"
                : "text-neutral-400 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>مجرة 3D</span>
          </button>

          <span className="w-px h-5 bg-white/10 mx-0.5 hidden sm:inline-block" />

          {/* 3D Auto-Rotate */}
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center gap-1.5 ${
              autoRotate
                ? "bg-sky-500/20 text-sky-200 shadow-inner shadow-sky-500/10"
                : "text-neutral-300 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? "animate-spin text-sky-300" : ""}`} style={{ animationDuration: "7s" }} />
            <span>{autoRotate ? "إيقاف الدوران" : "دوران 3D"}</span>
          </button>

          {/* Center / Fit Scene */}
          <button
            type="button"
            onClick={() => graphRef.current?.zoomToFit?.(650, 55)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-neutral-300 hover:text-white hover:bg-white/[0.06] transition-all duration-150 cursor-pointer flex items-center gap-1.5"
            title="توسيط المشهد ثلاثي الأبعاد"
          >
            <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
            <span>توسيط</span>
          </button>

          <span className="w-px h-5 bg-white/10 mx-0.5 hidden sm:inline-block" />

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center gap-1.5 ${
              isFullscreen
                ? "bg-emerald-500/20 text-emerald-200"
                : "text-neutral-300 hover:text-white hover:bg-white/[0.06]"
            }`}
            title={isFullscreen ? "الخروج من ملء الشاشة (Esc)" : "عرض بملء الشاشة"}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Expand className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span>{isFullscreen ? "تصغير" : "ملء الشاشة"}</span>
          </button>
        </div>

        {/* Instant 3D File Search */}
        <div className="relative pointer-events-auto w-56 sm:w-64">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-neutral-950/80 border border-white/10 focus-within:border-emerald-500/60 backdrop-blur-xl shadow-2xl shadow-black/60 transition-colors">
            <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن ملف أو مجلد..."
              className="w-full bg-transparent text-xs text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery("")} className="text-neutral-500 hover:text-white cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {searchMatches.length > 0 && (
            <div className="mt-1.5 rounded-xl bg-neutral-950/95 border border-neutral-800 shadow-2xl overflow-hidden backdrop-blur-md max-h-56 overflow-y-auto">
              {searchMatches.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    void handleInspectNode(node);
                  }}
                  className="w-full px-3 py-2 text-start hover:bg-emerald-500/15 flex items-center justify-between gap-2 text-xs border-b border-neutral-900 last:border-0 cursor-pointer"
                >
                  <span className="truncate text-neutral-200 font-mono" dir="ltr">
                    {node.id}
                  </span>
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: node.color }} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Hover Mini-Info Pill */}
      {hoveredNode && !selectedNode && (
        <div
          className="absolute bottom-14 right-3 z-20 px-3.5 py-2 rounded-xl bg-neutral-950/90 border border-emerald-500/40 backdrop-blur-md text-xs text-neutral-200 shadow-xl flex items-center gap-2.5 max-w-md"
          dir="rtl"
        >
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: hoveredNode.color }} />
          <div className="min-w-0">
            <p className="font-bold text-white truncate font-mono" dir="ltr">
              {hoveredNode.id === "__root__" ? hoveredNode.name : hoveredNode.id}
            </p>
            <p className="text-[11px] text-emerald-300">اضغط لعرض الكود والتفاصيل الكاملة</p>
          </div>
        </div>
      )}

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
        <span className="text-neutral-500 hidden sm:inline">• اضغط أي عقدة لعرض كودها وتفاصيلها</span>
      </div>

      {/* 3D WebGL Canvas */}
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Slide-Over Professional Code & Detailed Inspector Panel */}
      {selectedNode && (
        <div
          className="absolute top-14 bottom-3 left-3 z-30 w-[92%] sm:w-[440px] lg:w-[500px] rounded-2xl border border-neutral-700/80 bg-neutral-950/95 backdrop-blur-xl shadow-2xl shadow-black/80 flex flex-col overflow-hidden"
          dir="rtl"
        >
          {/* Drawer Header */}
          <div className="px-4 py-3 border-b border-neutral-800 bg-neutral-900/70 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: `${selectedNode.color}20`,
                  borderColor: `${selectedNode.color}55`,
                  color: selectedNode.color,
                }}
              >
                {selectedNode.group === "root" ? (
                  <Package className="w-4 h-4" />
                ) : selectedNode.group === "dir" ? (
                  <Folder className="w-4 h-4" />
                ) : (
                  <FileCode className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-white truncate">{selectedNode.name}</h4>
                <p className="text-[11px] text-neutral-400 font-mono truncate" dir="ltr">
                  {selectedNode.id === "__root__" ? repoName : selectedNode.id}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              className="p-1.5 rounded-lg bg-neutral-800/80 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors cursor-pointer shrink-0"
              title="إغلاق لوحة التفاصيل"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Case 1: Code / File Node */}
            {selectedNode.filePath ? (
              <>
                {/* Role & Summary Banner */}
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-emerald-200">
                      {detectLanguageAndRole(selectedNode.filePath).language}
                    </p>
                    <p className="text-neutral-300 leading-relaxed">
                      {detectLanguageAndRole(selectedNode.filePath).roleAr}
                    </p>
                  </div>
                </div>

                {/* Detailed Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-center">
                    <div className="text-[10px] text-neutral-400">الحجم</div>
                    <div className="text-xs font-bold text-white font-mono mt-0.5">
                      {formatBytes(selectedNode.size || fileCode.length)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-center">
                    <div className="text-[10px] text-neutral-400">عدد الأسطر</div>
                    <div className="text-xs font-bold text-sky-300 font-mono mt-0.5">
                      {codeInsights ? codeInsights.totalLines : "—"}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-center">
                    <div className="text-[10px] text-neutral-400">الدوال</div>
                    <div className="text-xs font-bold text-emerald-300 font-mono mt-0.5">
                      {codeInsights ? codeInsights.functionsCount : "—"}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-center">
                    <div className="text-[10px] text-neutral-400">الاستيرادات</div>
                    <div className="text-xs font-bold text-purple-300 font-mono mt-0.5">
                      {codeInsights ? codeInsights.importsCount : "—"}
                    </div>
                  </div>
                </div>

                {/* Imports / Exports Tags */}
                {codeInsights && (codeInsights.exportsList.length > 0 || codeInsights.importsList.length > 0) && (
                  <div className="space-y-2">
                    {codeInsights.exportsList.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-neutral-400">التصديرات الرئيسية (Exports):</div>
                        <div className="flex flex-wrap gap-1.5" dir="ltr">
                          {codeInsights.exportsList.map((exp) => (
                            <span
                              key={exp}
                              className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono"
                            >
                              {exp}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {codeInsights.importsList.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-neutral-400">المكتبات والملفات المرتبطة (Imports):</div>
                        <div className="flex flex-wrap gap-1.5" dir="ltr">
                          {codeInsights.importsList.slice(0, 8).map((imp) => (
                            <span
                              key={imp}
                              className="px-2 py-0.5 rounded-md bg-neutral-900 border border-neutral-800 text-neutral-300 text-[10px] font-mono"
                            >
                              {imp}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    disabled={!fileCode}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-100 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? "تم النسخ" : "نسخ الكود"}</span>
                  </button>

                  {onSelectFile && (
                    <button
                      type="button"
                      onClick={() => onSelectFile(selectedNode.filePath!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>فتح في مستعرض الملفات</span>
                    </button>
                  )}

                  {resolvedOwner && resolvedRepo && (
                    <a
                      href={`https://github.com/${resolvedOwner}/${resolvedRepo}/blob/${branch}/${selectedNode.filePath}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs font-semibold transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>GitHub</span>
                    </a>
                  )}
                </div>

                {/* Live Line-Numbered Code Viewer */}
                <div className="rounded-xl border border-neutral-800 bg-[#080c17] overflow-hidden">
                  <div className="px-3 py-2 border-b border-neutral-800/80 bg-neutral-900/70 flex items-center justify-between text-[11px] text-neutral-400">
                    <span className="flex items-center gap-1.5 font-semibold text-neutral-200">
                      <FileText className="w-3.5 h-3.5 text-sky-400" />
                      معاينة الكود المباشر
                    </span>
                    <span className="font-mono" dir="ltr">
                      {selectedNode.name}
                    </span>
                  </div>

                  {isLoadingCode ? (
                    <div className="py-10 flex items-center justify-center gap-2 text-xs text-neutral-400">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                      <span>جاري جلب الكود من GitHub...</span>
                    </div>
                  ) : codeError ? (
                    <div className="p-4 text-xs text-amber-300">{codeError}</div>
                  ) : (
                    <div className="max-h-72 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-neutral-200" dir="ltr">
                      <pre className="whitespace-pre">
                        {fileCode.split(/\r?\n/).slice(0, 260).map((line, i) => (
                          <div key={i} className="flex gap-3 hover:bg-white/[0.03] px-1 rounded">
                            <span className="text-neutral-600 select-none w-7 text-right shrink-0">{i + 1}</span>
                            <span className="text-neutral-200">{line || " "}</span>
                          </div>
                        ))}
                      </pre>
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Case 2: Folder or Repo Root Node */
              <>
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-center">
                    <div className="text-[10px] text-neutral-400">عناصر مباشرة</div>
                    <div className="text-sm font-bold text-white font-mono mt-0.5">{selectedFolderChildren.length}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-center">
                    <div className="text-[10px] text-neutral-400">إجمالي الملفات</div>
                    <div className="text-sm font-bold text-sky-300 font-mono mt-0.5">{selectedFolderDescendantFiles.length}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-900/90 border border-neutral-800 text-center">
                    <div className="text-[10px] text-neutral-400">الحجم الكلي</div>
                    <div className="text-sm font-bold text-emerald-300 font-mono mt-0.5">
                      {formatBytes(selectedFolderDescendantFiles.reduce((acc, f) => acc + (f.size || 0), 0))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-neutral-300">
                    محتويات {selectedNode.group === "root" ? "المستودع" : "المجلد"} (اضغط لأي ملف لعرض كوده):
                  </div>
                  <div className="space-y-1 max-h-80 overflow-y-auto pr-0.5">
                    {selectedFolderChildren.map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => void handleInspectNode(child)}
                        className="w-full px-3 py-2 rounded-xl bg-neutral-900/80 hover:bg-neutral-800/90 border border-neutral-800 hover:border-emerald-500/40 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: child.color }} />
                          <span className="text-neutral-100 font-mono truncate" dir="ltr">
                            {child.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-[11px] text-neutral-400">
                          {child.size > 0 && <span className="font-mono">{formatBytes(child.size)}</span>}
                          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
