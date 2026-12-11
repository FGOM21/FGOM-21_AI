import React, { useEffect, useRef, useState } from "react";
import { WebContainer, FileSystemTree } from "@webcontainer/api";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import {
  Terminal as TerminalIcon,
  GitBranch,
  X,
  RefreshCw,
  Loader2,
  Trash2,
  ChevronUp,
  ChevronDown,
  ExternalLink,
  AlertTriangle,
  Play,
} from "lucide-react";

export interface WebContainerSyncFile {
  name: string;
  content: string;
}

export interface WebContainerPackageRequest {
  id: string;
  action: "install" | "uninstall";
  packageName: string;
}

export interface WebContainerPackageResult extends WebContainerPackageRequest {
  success: boolean;
  error?: string;
  packageJson?: string;
}

export interface StudioConsoleEntry {
  type: "log" | "error" | "warn" | "info" | "cmd";
  text: string;
  time: string;
}

interface WebContainerTerminalProps {
  projectName: string;
  files: WebContainerSyncFile[];
  consoleLogs: StudioConsoleEntry[];
  onClearConsoleLogs: () => void;
  onSyncFilesFromContainer?: (synced: WebContainerSyncFile[]) => void;
  onCreateOrUpdateFile?: (name: string, content: string) => void;
  onDeleteFile?: (name: string) => void;
  onSelectFile?: (name: string) => void;
  onRunPython?: () => void;
  onGoLive?: () => void;
  isGoLiveActive?: boolean;
  onServerReady?: (url: string, port: number) => void;
  packageInstallRequest?: WebContainerPackageRequest | null;
  onPackageInstallResult?: (result: WebContainerPackageResult) => void;
  onOpenPushGitHub: (latestFiles?: WebContainerSyncFile[]) => void;
  onClose: () => void;
}

// WebContainer allows only ONE booted instance per browser tab — keep a clean singleton
async function getOrBootWebContainer(): Promise<WebContainer> {
  const win = window as any;
  if (win.__fgom21WebContainerInstance) {
    return win.__fgom21WebContainerInstance as WebContainer;
  }
  if (!win.__fgom21WebContainerBootPromise) {
    win.__fgom21WebContainerBootPromise = WebContainer.boot()
      .then((instance) => {
        win.__fgom21WebContainerInstance = instance;
        return instance;
      })
      .catch((err) => {
        win.__fgom21WebContainerBootPromise = null;
        throw err;
      });
  }
  return win.__fgom21WebContainerBootPromise as Promise<WebContainer>;
}

function buildFileSystemTree(files: WebContainerSyncFile[]): FileSystemTree {
  const tree: FileSystemTree = {};
  const hasPkgJson = files.some((f) => f.name.replace(/^\/+/, "").toLowerCase() === "package.json");

  const allFiles: WebContainerSyncFile[] =
    files.length === 0 || hasPkgJson
      ? files
      : [
        ...files,
        {
          name: "package.json",
          content: JSON.stringify(
            {
              name: "fgom21-studio-project",
              version: "1.0.0",
              private: true,
              scripts: {
                start: "node script.js",
              },
            },
            null,
            2
          ),
        },
      ];

  for (const file of allFiles) {
    const segments = file.name
      .replace(/^\/+/, "")
      .split("/")
      .filter((seg) => seg && seg !== "." && seg !== "..");
    if (segments.length === 0) continue;

    let cursor: FileSystemTree = tree;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const isLast = i === segments.length - 1;
      if (isLast) {
        cursor[seg] = { file: { contents: file.content } };
      } else {
        const existing = cursor[seg];
        if (!existing || !("directory" in existing)) {
          cursor[seg] = { directory: {} };
        }
        cursor = (cursor[seg] as { directory: FileSystemTree }).directory;
      }
    }
  }

  return tree;
}

function normalizeWorkspacePath(name: string): string {
  return name
    .replace(/^\/+/, "")
    .split("/")
    .filter((segment) => segment && segment !== "." && segment !== "..")
    .join("/");
}

interface RunnablePackage {
  path: string;
  cwd: string;
  scripts: Record<string, string>;
}

function findRunnablePackages(files: WebContainerSyncFile[]): RunnablePackage[] {
  return files
    .filter((file) => normalizeWorkspacePath(file.name).endsWith("package.json"))
    .flatMap((file) => {
      try {
        const path = normalizeWorkspacePath(file.name);
        const parsed = JSON.parse(file.content);
        const scripts =
          parsed && typeof parsed.scripts === "object" && parsed.scripts !== null
            ? Object.fromEntries(
                Object.entries(parsed.scripts).filter(
                  ([, value]) => typeof value === "string" && value.trim()
                )
              ) as Record<string, string>
            : {};
        if (Object.keys(scripts).length === 0) return [];
        return [{
          path,
          cwd: path.slice(0, -"package.json".length).replace(/\/$/, ""),
          scripts,
        }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => {
      if (!a.cwd) return -1;
      if (!b.cwd) return 1;
      return a.path.localeCompare(b.path);
    });
}

function getDefaultRunScript(scripts: Record<string, string>): string {
  return ["dev", "start", "preview", "serve"].find((name) => scripts[name]) || "";
}

const IGNORED_SYNC_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".cache",
  "__pycache__",
]);

async function readAllTextFilesFromContainer(
  wc: WebContainer,
  dirPath = ".",
  prefix = "",
  acc: WebContainerSyncFile[] = []
): Promise<WebContainerSyncFile[]> {
  if (acc.length >= 60) return acc;
  try {
    const entries = await wc.fs.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (acc.length >= 60) break;
      const entryName = entry.name;
      if (IGNORED_SYNC_DIRS.has(entryName)) continue;
      const fullPath = dirPath === "." ? entryName : `${dirPath}/${entryName}`;
      const relPath = prefix ? `${prefix}/${entryName}` : entryName;

      if (entry.isDirectory()) {
        await readAllTextFilesFromContainer(wc, fullPath, relPath, acc);
      } else if (entry.isFile()) {
        if (/(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/i.test(entryName)) continue;
        try {
          const text = await wc.fs.readFile(fullPath, "utf-8");
          if (text.includes("\u0000") || text.length > 220_000) continue;
          acc.push({ name: relPath, content: text });
        } catch {
          // skip unreadable/binary files
        }
      }
    }
  } catch {
    // ignore missing dirs
  }
  return acc;
}

type PanelTab = "problems" | "output" | "terminal" | "ports";

export const WebContainerTerminal: React.FC<WebContainerTerminalProps> = ({
  projectName,
  files,
  consoleLogs,
  onClearConsoleLogs,
  onSyncFilesFromContainer,
  onCreateOrUpdateFile,
  onDeleteFile,
  onSelectFile,
  onRunPython,
  onGoLive,
  isGoLiveActive,
  onServerReady,
  packageInstallRequest,
  onPackageInstallResult,
  onOpenPushGitHub,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const wcRef = useRef<WebContainer | null>(null);
  const shellWriterRef = useRef<WritableStreamDefaultWriter<string> | null>(null);

  // Keep fresh refs for fallback interactive shell commands
  const filesRef = useRef<WebContainerSyncFile[]>(files);
  filesRef.current = files;
  const projectNameRef = useRef<string>(projectName);
  projectNameRef.current = projectName;
  const callbacksRef = useRef({
    onCreateOrUpdateFile,
    onDeleteFile,
    onRunPython,
    onOpenPushGitHub,
    onPackageInstallResult,
  });
  callbacksRef.current = {
    onCreateOrUpdateFile,
    onDeleteFile,
    onRunPython,
    onOpenPushGitHub,
    onPackageInstallResult,
  };

  const [activeTab, setActiveTab] = useState<PanelTab>("terminal");
  const [isMaximized, setIsMaximized] = useState(false);
  const [engineMode, setEngineMode] = useState<"booting" | "webcontainer" | "interactive">("booting");
  const [liveServers, setLiveServers] = useState<Array<{ port: number; url: string }>>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedPackagePath, setSelectedPackagePath] = useState("");
  const [selectedRunScript, setSelectedRunScript] = useState("");
  const [projectRunState, setProjectRunState] = useState<{
    status: "idle" | "installing" | "running" | "error" | "complete";
    message: string;
  }>({ status: "idle", message: "" });
  const projectRunProcessRef = useRef<{ kill: () => void } | null>(null);
  const projectRunIdRef = useRef(0);
  const runnablePackages = React.useMemo(() => findRunnablePackages(files), [files]);
  const selectedRunnablePackage =
    runnablePackages.find((pkg) => pkg.path === selectedPackagePath) ||
    runnablePackages[0];
  const currentRunScript =
    selectedRunScript && selectedRunnablePackage?.scripts[selectedRunScript]
      ? selectedRunScript
      : selectedRunnablePackage
        ? getDefaultRunScript(selectedRunnablePackage.scripts)
        : "";

  // Live Static Workspace Diagnostics for PROBLEMS tab
  const staticProblems = React.useMemo(() => {
    const items: Array<{ file: string; line: number; severity: "error" | "warn"; message: string }> = [];
    for (const f of files) {
      const lower = f.name.toLowerCase();
      if (lower.endsWith(".json")) {
        try {
          if (f.content.trim()) JSON.parse(f.content);
        } catch (err: any) {
          items.push({
            file: f.name,
            line: 1,
            severity: "error",
            message: `Invalid JSON: ${err?.message || "Syntax error"}`,
          });
        }
      } else if (lower.endsWith(".js") || lower.endsWith(".ts") || lower.endsWith(".jsx") || lower.endsWith(".tsx") || lower.endsWith(".css")) {
        const opens = (f.content.match(/\{/g) || []).length;
        const closes = (f.content.match(/\}/g) || []).length;
        if (opens !== closes) {
          items.push({
            file: f.name,
            line: f.content.split("\n").length,
            severity: "error",
            message: `Unbalanced curly braces: ${opens} '{' vs ${closes} '}'`,
          });
        }
      } else if (lower.endsWith(".py")) {
        const lines = f.content.split("\n");
        lines.forEach((ln, idx) => {
          const trimmed = ln.trim();
          if (/^(def|class|if|elif|else|for|while|try|except|finally)\b/.test(trimmed) && !trimmed.endsWith(":") && !trimmed.includes("#")) {
            items.push({
              file: f.name,
              line: idx + 1,
              severity: "warn",
              message: `Possible missing ':' at end of Python block statement`,
            });
          }
        });
      }
    }
    return items;
  }, [files]);

  const errorCount = consoleLogs.filter((l) => l.type === "error").length + staticProblems.filter((p) => p.severity === "error").length;
  const warnCount = consoleLogs.filter((l) => l.type === "warn").length + staticProblems.filter((p) => p.severity === "warn").length;
  const totalPortsCount = liveServers.length + (isGoLiveActive ? 1 : 0);

  // Sync editor files into WebContainer whenever files change
  const lastSyncedFilesRef = useRef<Map<string, string>>(new Map());
  const pendingFileSyncRef = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    const wc = wcRef.current;
    if (!wc || engineMode !== "webcontainer") return;

    const currentFiles = new Map<string, string>();
    files.forEach((file) => {
      const path = normalizeWorkspacePath(file.name);
      if (path) currentFiles.set(path, file.content);
    });
    const hasChanged =
      currentFiles.size !== lastSyncedFilesRef.current.size ||
      [...currentFiles].some(([name, content]) => lastSyncedFilesRef.current.get(name) !== content);
    if (!hasChanged) return;

    const tree = buildFileSystemTree(files);
    pendingFileSyncRef.current = pendingFileSyncRef.current.then(async () => {
      const removedNames = [...lastSyncedFilesRef.current.keys()].filter(
        (name) => !currentFiles.has(name)
      );
      await Promise.all(removedNames.map((name) => wc.fs.rm(name, { force: true })));
      await wc.mount(tree);
      lastSyncedFilesRef.current = currentFiles;
    }).catch((err) => {
      console.error("Failed to sync editor files to WebContainer:", err);
    });
  }, [files, engineMode]);

  // Refit xterm whenever switching back to terminal tab or toggling maximize
  useEffect(() => {
    if (activeTab !== "terminal") return;
    const id = window.setTimeout(() => {
      try {
        fitAddonRef.current?.fit();
        termRef.current?.focus();
      } catch {}
    }, 30);
    return () => window.clearTimeout(id);
  }, [activeTab, isMaximized]);

  useEffect(() => {
    let disposed = false;
    let resizeObserver: ResizeObserver | null = null;
    let shellProcess: any = null;

    const slugifyProject = (name: string) =>
      name
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "workspace";

    // Start guaranteed-working interactive xterm.js shell (used if WebContainer cannot isolate/boot)
    const startInteractiveFallbackShell = (term: XTerm, reasonNote?: string) => {
      setEngineMode("interactive");
      let inputBuffer = "";
      const history: string[] = [];
      let historyIdx = -1;

      const writePrompt = () => {
        const dir = slugifyProject(projectNameRef.current);
        term.write(`\r\n\x1b[32mfgom21\x1b[0m:\x1b[36m~/${dir}\x1b[0m$ `);
      };

      term.writeln("\x1b[1;36mFGOM21 VS Code Integrated Terminal\x1b[0m \x1b[90m(Interactive Shell)\x1b[0m");
      if (reasonNote) {
        term.writeln(`\x1b[90m${reasonNote}\x1b[0m`);
      }
      term.writeln("\x1b[90mType \x1b[33mhelp\x1b[90m for commands: ls, cat, touch, rm, node, python, git status, git push, clear\x1b[0m");
      writePrompt();

      const executeCommand = (rawCmd: string) => {
        const trimmed = rawCmd.trim();
        if (!trimmed) {
          writePrompt();
          return;
        }
        history.push(trimmed);
        historyIdx = history.length;

        const parts = trimmed.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || [];
        const cmd = (parts[0] || "").toLowerCase();
        const args = parts.slice(1).map((a) => a.replace(/^["']|["']$/g, ""));
        const currentFiles = filesRef.current;

        if (cmd === "clear" || cmd === "cls") {
          term.clear();
          writePrompt();
          return;
        }

        if (cmd === "help") {
          term.writeln("\r\n\x1b[1;32mAvailable Workspace Commands:\x1b[0m");
          term.writeln("  \x1b[36mls / dir\x1b[0m              List project files");
          term.writeln("  \x1b[36mpwd\x1b[0m                   Print working directory");
          term.writeln("  \x1b[36mcat <file>\x1b[0m            Show file contents");
          term.writeln("  \x1b[36mtouch <file>\x1b[0m          Create a new file in editor");
          term.writeln("  \x1b[36mrm <file>\x1b[0m             Delete a file from editor");
          term.writeln("  \x1b[36mecho <text>\x1b[0m           Print text (supports > file)");
          term.writeln("  \x1b[36mnode <file.js>\x1b[0m        Run a JavaScript file");
          term.writeln("  \x1b[36mnode -e \"code\"\x1b[0m        Evaluate JavaScript inline");
          term.writeln("  \x1b[36mpython / python3\x1b[0m      Run active Python script (Pyodide 3.12)");
          term.writeln("  \x1b[36mgit status\x1b[0m            Show workspace files status");
          term.writeln("  \x1b[36mgit push\x1b[0m              Open GitHub Push (Public / Private)");
          term.writeln("  \x1b[36mclear\x1b[0m                 Clear terminal screen");
          writePrompt();
          return;
        }

        if (cmd === "pwd") {
          term.writeln(`\r\n/workspace/${slugifyProject(projectNameRef.current)}`);
          writePrompt();
          return;
        }

        if (cmd === "whoami") {
          term.writeln("\r\nfgom21-developer");
          writePrompt();
          return;
        }

        if (cmd === "uname") {
          term.writeln("\r\nLinux fgom21-vscode 6.8.0 wasm32 GNU/Linux");
          writePrompt();
          return;
        }

        if (cmd === "date") {
          term.writeln(`\r\n${new Date().toString()}`);
          writePrompt();
          return;
        }

        if (cmd === "ls" || cmd === "ll" || cmd === "dir") {
          term.writeln("");
          if (currentFiles.length === 0) {
            term.writeln("\x1b[90m(empty workspace)\x1b[0m");
          } else {
            for (const f of currentFiles) {
              const sizeStr = `${f.content.length}B`.padStart(8, " ");
              const color = f.name.endsWith(".py")
                ? "\x1b[33m"
                : f.name.endsWith(".js") || f.name.endsWith(".ts")
                ? "\x1b[36m"
                : f.name.endsWith(".html")
                ? "\x1b[32m"
                : "\x1b[37m";
              term.writeln(`  \x1b[90m-rw-r--r-- ${sizeStr}\x1b[0m  ${color}${f.name}\x1b[0m`);
            }
          }
          writePrompt();
          return;
        }

        if (cmd === "cat") {
          const target = args[0];
          if (!target) {
            term.writeln("\r\n\x1b[31mcat: missing file operand\x1b[0m");
          } else {
            const found = currentFiles.find((f) => f.name === target || f.name.endsWith(`/${target}`));
            if (!found) {
              term.writeln(`\r\n\x1b[31mcat: ${target}: No such file or directory\x1b[0m`);
            } else {
              term.writeln("");
              const lines = found.content.split("\n");
              lines.slice(0, 120).forEach((line, idx) => {
                term.writeln(`\x1b[90m${String(idx + 1).padStart(3, " ")} |\x1b[0m ${line}`);
              });
              if (lines.length > 120) {
                term.writeln(`\x1b[90m... (${lines.length - 120} more lines)\x1b[0m`);
              }
            }
          }
          writePrompt();
          return;
        }

        if (cmd === "touch") {
          const target = args[0];
          if (!target) {
            term.writeln("\r\n\x1b[31mtouch: missing file operand\x1b[0m");
          } else {
            callbacksRef.current.onCreateOrUpdateFile?.(target, "");
            term.writeln(`\r\n\x1b[32m✔ Created ${target}\x1b[0m`);
          }
          writePrompt();
          return;
        }

        if (cmd === "rm") {
          const target = args.find((a) => !a.startsWith("-"));
          if (!target) {
            term.writeln("\r\n\x1b[31mrm: missing file operand\x1b[0m");
          } else {
            const exists = currentFiles.some((f) => f.name === target);
            if (!exists) {
              term.writeln(`\r\n\x1b[31mrm: cannot remove '${target}': No such file\x1b[0m`);
            } else {
              callbacksRef.current.onDeleteFile?.(target);
              term.writeln(`\r\n\x1b[33m✔ Removed ${target}\x1b[0m`);
            }
          }
          writePrompt();
          return;
        }

        if (cmd === "echo") {
          const redirIdx = trimmed.indexOf(">");
          if (redirIdx !== -1) {
            const textPart = trimmed.slice(4, redirIdx).trim().replace(/^["']|["']$/g, "");
            const filePart = trimmed.slice(redirIdx + 1).trim().replace(/^["']|["']$/g, "");
            if (filePart) {
              callbacksRef.current.onCreateOrUpdateFile?.(filePart, textPart + "\n");
              term.writeln(`\r\n\x1b[32m✔ Wrote to ${filePart}\x1b[0m`);
            }
          } else {
            term.writeln(`\r\n${args.join(" ")}`);
          }
          writePrompt();
          return;
        }

        if (cmd === "node") {
          if (args[0] === "-v" || args[0] === "--version") {
            term.writeln("\r\nv20.18.0 (FGOM21 Browser Runtime)");
            writePrompt();
            return;
          }
          let codeToRun = "";
          if (args[0] === "-e" || args[0] === "--eval") {
            codeToRun = args.slice(1).join(" ");
          } else if (args[0]) {
            const found = currentFiles.find((f) => f.name === args[0]);
            if (!found) {
              term.writeln(`\r\n\x1b[31mError: Cannot find module '${args[0]}'\x1b[0m`);
              writePrompt();
              return;
            }
            codeToRun = found.content;
          } else {
            term.writeln("\r\n\x1b[90mUsage: node <file.js> | node -e \"console.log(1+1)\"\x1b[0m");
            writePrompt();
            return;
          }
          term.writeln("");
          const capturedConsole = {
            log: (...vals: any[]) => term.writeln(vals.map((v) => (typeof v === "object" ? JSON.stringify(v, null, 2) : String(v))).join(" ")),
            error: (...vals: any[]) => term.writeln(`\x1b[31m${vals.map(String).join(" ")}\x1b[0m`),
            warn: (...vals: any[]) => term.writeln(`\x1b[33m${vals.map(String).join(" ")}\x1b[0m`),
            info: (...vals: any[]) => term.writeln(`\x1b[36m${vals.map(String).join(" ")}\x1b[0m`),
          };
          try {
            const fn = new Function("console", codeToRun);
            const result = fn(capturedConsole);
            if (result !== undefined) {
              term.writeln(`\x1b[90m=> ${typeof result === "object" ? JSON.stringify(result) : String(result)}\x1b[0m`);
            }
          } catch (err: any) {
            term.writeln(`\x1b[31m${err?.stack || err?.message || String(err)}\x1b[0m`);
          }
          writePrompt();
          return;
        }

        if (cmd === "python" || cmd === "python3" || cmd === "py") {
          if (args[0] === "-v" || args[0] === "--version" || args[0] === "-V") {
            term.writeln("\r\nPython 3.12.7 (Pyodide WebAssembly)");
            writePrompt();
            return;
          }
          term.writeln("\r\n\x1b[33m🐍 Executing Python in Pyodide 3.12 runtime (check OUTPUT tab for logs)...\x1b[0m");
          callbacksRef.current.onRunPython?.();
          writePrompt();
          return;
        }

        if (cmd === "git") {
          const sub = (args[0] || "").toLowerCase();
          if (sub === "status") {
            term.writeln("\r\nOn branch \x1b[32mmain\x1b[0m");
            term.writeln(`Workspace files ready to commit (${currentFiles.length}):`);
            currentFiles.slice(0, 20).forEach((f) => {
              term.writeln(`  \x1b[32mmodified:   ${f.name}\x1b[0m`);
            });
            term.writeln("\x1b[90mRun 'git push' to publish directly to GitHub (Public or Private).\x1b[0m");
          } else if (sub === "push" || sub === "commit") {
            term.writeln("\r\n\x1b[35m🚀 Opening GitHub Push dialog (Public / Private)...\x1b[0m");
            callbacksRef.current.onOpenPushGitHub?.();
          } else {
            term.writeln("\r\n\x1b[90mSupported git commands: git status, git push\x1b[0m");
          }
          writePrompt();
          return;
        }

        if (cmd === "npm" || cmd === "npx" || cmd === "pnpm" || cmd === "yarn") {
          term.writeln(
            `\r\n\x1b[33m⚠ Full '${cmd}' package runner requires Cross-Origin Isolation (open via https:// or http://localhost).\x1b[0m`
          );
          term.writeln("\x1b[90mTip: You can still install npm CDN packages via the Extensions panel on the left Activity Bar.\x1b[0m");
          writePrompt();
          return;
        }

        term.writeln(`\r\n\x1b[31mbash: ${cmd}: command not found\x1b[0m \x1b[90m(type 'help' for available commands)\x1b[0m`);
        writePrompt();
      };

      term.onData((data) => {
        if (data === "\r") {
          const cmd = inputBuffer;
          inputBuffer = "";
          executeCommand(cmd);
        } else if (data === "\u0003") {
          // Ctrl+C
          inputBuffer = "";
          term.write("^C");
          writePrompt();
        } else if (data === "\u000c") {
          // Ctrl+L
          term.clear();
          writePrompt();
        } else if (data === "\u007f" || data === "\b") {
          // Backspace
          if (inputBuffer.length > 0) {
            inputBuffer = inputBuffer.slice(0, -1);
            term.write("\b \b");
          }
        } else if (data === "\x1b[A") {
          // Up arrow
          if (history.length > 0 && historyIdx > 0) {
            historyIdx -= 1;
            const nextCmd = history[historyIdx];
            term.write("\r\x1b[K");
            const dir = slugifyProject(projectNameRef.current);
            term.write(`\x1b[32mfgom21\x1b[0m:\x1b[36m~/${dir}\x1b[0m$ ${nextCmd}`);
            inputBuffer = nextCmd;
          }
        } else if (data === "\x1b[B") {
          // Down arrow
          if (historyIdx < history.length - 1) {
            historyIdx += 1;
            const nextCmd = history[historyIdx];
            term.write("\r\x1b[K");
            const dir = slugifyProject(projectNameRef.current);
            term.write(`\x1b[32mfgom21\x1b[0m:\x1b[36m~/${dir}\x1b[0m$ ${nextCmd}`);
            inputBuffer = nextCmd;
          } else if (historyIdx === history.length - 1) {
            historyIdx = history.length;
            term.write("\r\x1b[K");
            const dir = slugifyProject(projectNameRef.current);
            term.write(`\x1b[32mfgom21\x1b[0m:\x1b[36m~/${dir}\x1b[0m$ `);
            inputBuffer = "";
          }
        } else if (data === "\t") {
          // Simple filename tab autocomplete
          const tokens = inputBuffer.split(" ");
          const last = tokens[tokens.length - 1] || "";
          if (last) {
            const match = filesRef.current.find((f) => f.name.startsWith(last));
            if (match) {
              const rest = match.name.slice(last.length);
              inputBuffer += rest;
              term.write(rest);
            }
          }
        } else if (data >= " " || data.length > 1) {
          // Printable characters or paste (strip newlines if pasted)
          const clean = data.replace(/\r?\n/g, " ");
          inputBuffer += clean;
          term.write(clean);
        }
      });
    };

    const init = async () => {
      if (!containerRef.current) return;

      const term = new XTerm({
        cursorBlink: true,
        cursorStyle: "bar",
        fontFamily: "'Cascadia Code', 'JetBrains Mono', 'Fira Code', Consolas, ui-monospace, monospace",
        fontSize: 13,
        lineHeight: 1.4,
        convertEol: true,
        scrollback: 2000,
        theme: {
          background: "#141418",
          foreground: "#cccccc",
          cursor: "#10b981",
          cursorAccent: "#141418",
          selectionBackground: "rgba(38, 79, 120, 0.7)",
          black: "#18181b",
          red: "#f14c4c",
          green: "#23d18b",
          yellow: "#f5f543",
          blue: "#3b8eea",
          magenta: "#d670d6",
          cyan: "#29b8db",
          white: "#e5e5e5",
          brightBlack: "#666666",
          brightRed: "#f14c4c",
          brightGreen: "#23d18b",
          brightYellow: "#f5f543",
          brightBlue: "#3b8eea",
          brightMagenta: "#d670d6",
          brightCyan: "#29b8db",
          brightWhite: "#ffffff",
        },
      });
      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      term.open(containerRef.current);

      termRef.current = term;
      fitAddonRef.current = fitAddon;

      resizeObserver = new ResizeObserver(() => {
        try {
          fitAddon.fit();
          shellProcess?.resize({ cols: term.cols, rows: term.rows });
        } catch {}
      });
      resizeObserver.observe(containerRef.current);

      setTimeout(() => {
        try {
          fitAddon.fit();
          term.focus();
        } catch {}
      }, 50);

      // If browser is not Cross-Origin Isolated (e.g. LAN HTTP IP), immediately launch full interactive xterm.js shell
      if (typeof window !== "undefined" && !window.crossOriginIsolated) {
        startInteractiveFallbackShell(
          term,
          "Info: Open via https:// or http://localhost to enable full Node.js/npm WebContainers."
        );
        return;
      }

      try {
        term.writeln("\x1b[36m⚡ Booting WebContainer (Node.js + npm + jsh)...\x1b[0m");
        const wc = await getOrBootWebContainer();
        if (disposed) return;

        wcRef.current = wc;
        const tree = buildFileSystemTree(filesRef.current);
        await wc.mount(tree);
        lastSyncedFilesRef.current = new Map(
          filesRef.current
            .map((file) => [normalizeWorkspacePath(file.name), file.content] as const)
            .filter(([name]) => Boolean(name))
        );

        wc.on("server-ready", (port, url) => {
          if (disposed) return;
          setLiveServers((prev) => {
            const exists = prev.some((s) => s.port === port);
            return exists ? prev.map((s) => (s.port === port ? { port, url } : s)) : [...prev, { port, url }];
          });
          onServerReady?.(url, port);
          term.writeln(`\r\n\x1b[32m✔ Local Dev Server listening on port ${port}: ${url}\x1b[0m\r\n`);
        });

        shellProcess = await wc.spawn("jsh", {
          terminal: {
            cols: term.cols || 80,
            rows: term.rows || 18,
          },
        });

        if (disposed) {
          shellProcess.kill();
          return;
        }

        const writer = shellProcess.input.getWriter();
        shellWriterRef.current = writer;

        shellProcess.output.pipeTo(
          new WritableStream({
            write(data) {
              term.write(data);
            },
          })
        );

        term.onData((data) => {
          writer.write(data).catch(() => {});
        });

        setEngineMode("webcontainer");
        setTimeout(() => {
          try {
            fitAddon.fit();
            shellProcess?.resize({ cols: term.cols, rows: term.rows });
            term.focus();
          } catch {}
        }, 60);
      } catch (err: any) {
        if (disposed) return;
        const msg = err?.message || String(err);
        startInteractiveFallbackShell(
          term,
          `WebContainer unavailable (${msg}) — switched to FGOM21 Interactive Shell.`
        );
      }
    };

    void init();

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      try {
        shellWriterRef.current?.releaseLock();
      } catch {}
      try {
        shellProcess?.kill();
      } catch {}
      try {
        termRef.current?.dispose();
      } catch {}
    };
  }, []);

  useEffect(() => {
    const request = packageInstallRequest;
    if (!request || engineMode === "booting") return;

    let disposed = false;
    let settled = false;
    let stopProcess: (() => void) | null = null;
    const reportResult = (result: WebContainerPackageResult) => {
      if (settled) return;
      settled = true;
      callbacksRef.current.onPackageInstallResult?.(result);
    };

    const wc = wcRef.current;
    if (engineMode !== "webcontainer" || !wc) {
      const error = "تعذر تشغيل npm: بيئة WebContainer غير متاحة. افتح الموقع عبر localhost أو HTTPS مع عزل المتصفح.";
      termRef.current?.writeln(`\r\n\x1b[31m${error}\x1b[0m\r\n`);
      reportResult({ ...request, success: false, error });
      return;
    }

    const term = termRef.current;
    term?.writeln(`\r\n\x1b[36m$ npm ${request.action} ${request.packageName}\x1b[0m\r\n`);

    void (async () => {
      try {
        const process = await wc.spawn("npm", [request.action, request.packageName]);
        stopProcess = () => process.kill();
        if (disposed) {
          process.kill();
          return;
        }

        const outputComplete = process.output.pipeTo(
          new WritableStream<string>({
            write(data) {
              termRef.current?.write(data);
            },
          })
        );
        const exitCode = await process.exit;
        await outputComplete;
        if (disposed) return;

        if (exitCode !== 0) {
          const error = `npm ${request.action} انتهى برمز خروج ${exitCode}. راجع مخرجات الطرفية.`;
          reportResult({ ...request, success: false, error });
          return;
        }

        const packageJson = await wc.fs.readFile("package.json", "utf-8");
        reportResult({ ...request, success: true, packageJson });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        reportResult({ ...request, success: false, error: `فشل npm ${request.action}: ${message}` });
      }
    })();

    return () => {
      disposed = true;
      if (!settled) {
        stopProcess?.();
        reportResult({
          ...request,
          success: false,
          error: "تم إيقاف عملية npm قبل اكتمالها.",
        });
      }
    };
  }, [packageInstallRequest, engineMode]);

  const handleSyncToEditorAndPush = async (openPushAfter: boolean) => {
    const wc = wcRef.current;
    if (!wc) {
      if (openPushAfter) onOpenPushGitHub();
      return;
    }
    setIsSyncing(true);
    try {
      const latest = await readAllTextFilesFromContainer(wc);
      if (latest.length > 0) {
        onSyncFilesFromContainer?.(latest);
      }
      if (openPushAfter) {
        onOpenPushGitHub(latest.length > 0 ? latest : undefined);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleClearActive = () => {
    if (activeTab === "terminal") {
      termRef.current?.clear();
      termRef.current?.focus();
    } else {
      onClearConsoleLogs();
    }
  };

  const handleRunProject = async () => {
    const pkg = selectedRunnablePackage;
    const script = currentRunScript;
    const wc = wcRef.current;
    const term = termRef.current;
    if (!pkg || !script) {
      setProjectRunState({
        status: "error",
        message: "اختر مشروع Node.js وسكربت تشغيل مثل dev أو start.",
      });
      return;
    }
    if (engineMode !== "webcontainer" || !wc) {
      const message =
        "تشغيل مشاريع Node.js يتطلب WebContainer. افتح الاستوديو عبر localhost أو HTTPS مع عزل المتصفح.";
      setProjectRunState({ status: "error", message });
      term?.writeln(`\r\n\x1b[31m${message}\x1b[0m\r\n`);
      return;
    }

    const runId = ++projectRunIdRef.current;
    projectRunProcessRef.current?.kill();
    projectRunProcessRef.current = null;
    setActiveTab("terminal");
    setProjectRunState({ status: "installing", message: "جاري تثبيت اعتماديات المشروع..." });
    term?.writeln(`\r\n\x1b[36m$ npm install (${pkg.cwd || "."})\x1b[0m\r\n`);

    const pipeOutput = (process: Awaited<ReturnType<WebContainer["spawn"]>>) =>
      process.output.pipeTo(
        new WritableStream<string>({
          write(data) {
            termRef.current?.write(data);
          },
        })
      );

    try {
      await pendingFileSyncRef.current;
      if (runId !== projectRunIdRef.current) return;

      const installProcess = await wc.spawn(
        "npm",
        ["install", "--no-audit", "--no-fund"],
        { cwd: pkg.cwd || "." }
      );
      projectRunProcessRef.current = installProcess;
      const installOutput = pipeOutput(installProcess);
      const installExitCode = await installProcess.exit;
      await installOutput;
      if (runId !== projectRunIdRef.current) return;
      projectRunProcessRef.current = null;
      if (installExitCode !== 0) {
        throw new Error(`npm install انتهى برمز خروج ${installExitCode}. راجع مخرجات الطرفية.`);
      }

      const scriptCommand = pkg.scripts[script];
      const scriptArgs = ["run", script];
      if (/\b(vite|astro|svelte-kit|webpack-dev-server)\b/i.test(scriptCommand)) {
        scriptArgs.push("--", "--host", "0.0.0.0");
      } else if (/\bnext\b/i.test(scriptCommand)) {
        scriptArgs.push("--", "--hostname", "0.0.0.0");
      }

      term?.writeln(`\r\n\x1b[36m$ npm ${scriptArgs.join(" ")} (${pkg.cwd || "."})\x1b[0m\r\n`);
      const runProcess = await wc.spawn("npm", scriptArgs, { cwd: pkg.cwd || "." });
      projectRunProcessRef.current = runProcess;
      const runOutput = pipeOutput(runProcess);
      setProjectRunState({
        status: "running",
        message: `يعمل الآن: npm run ${script} — ${pkg.cwd || "جذر المشروع"}`,
      });

      void runProcess.exit.then(async (exitCode) => {
        await runOutput;
        if (runId !== projectRunIdRef.current) return;
        projectRunProcessRef.current = null;
        setProjectRunState(
          exitCode === 0
            ? { status: "complete", message: "انتهى أمر التشغيل بنجاح." }
            : { status: "error", message: `انتهى سكربت ${script} برمز خروج ${exitCode}.` }
        );
      });
    } catch (error) {
      if (runId !== projectRunIdRef.current) return;
      projectRunProcessRef.current = null;
      const message = error instanceof Error ? error.message : String(error);
      setProjectRunState({ status: "error", message });
      term?.writeln(`\r\n\x1b[31m${message}\x1b[0m\r\n`);
    }
  };

  return (
    <div
      className={`${
        isMaximized ? "h-[52vh]" : "h-44 sm:h-48"
      } border-t border-[#2b2b34] bg-[#141418] flex flex-col shrink-0 transition-[height] duration-150`}
      dir="ltr"
    >
      {/* Authentic Single-Row VS Code Workbench Panel Header */}
      <div className="h-9 px-3 bg-[#18181d] border-b border-[#26262e] flex items-center justify-between gap-2 text-[11px] select-none shrink-0">
        {/* VS Code Panel Tabs: PROBLEMS | OUTPUT | TERMINAL | PORTS */}
        <div className="flex items-center gap-4 h-full overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab("problems")}
            className={`h-full flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase border-b-2 transition-colors cursor-pointer shrink-0 ${
              activeTab === "problems"
                ? "text-white border-emerald-400"
                : "text-neutral-400 hover:text-neutral-200 border-transparent"
            }`}
          >
            <span>PROBLEMS</span>
            {(errorCount > 0 || warnCount > 0) && (
              <span className="px-1.5 py-0.2 rounded-full bg-red-500/20 text-red-300 text-[10px] font-mono">
                {errorCount + warnCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("output")}
            className={`h-full flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase border-b-2 transition-colors cursor-pointer shrink-0 ${
              activeTab === "output"
                ? "text-white border-emerald-400"
                : "text-neutral-400 hover:text-neutral-200 border-transparent"
            }`}
          >
            <span>OUTPUT</span>
            {consoleLogs.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-neutral-700 text-neutral-200 text-[10px] font-mono">
                {consoleLogs.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("terminal")}
            className={`h-full flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase border-b-2 transition-colors cursor-pointer shrink-0 ${
              activeTab === "terminal"
                ? "text-white border-emerald-400"
                : "text-neutral-400 hover:text-neutral-200 border-transparent"
            }`}
          >
            <span>TERMINAL</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("ports")}
            className={`h-full flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase border-b-2 transition-colors cursor-pointer shrink-0 ${
              activeTab === "ports"
                ? "text-white border-emerald-400"
                : "text-neutral-400 hover:text-neutral-200 border-transparent"
            }`}
          >
            <span>PORTS</span>
            {totalPortsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px] font-mono">
                {totalPortsCount}
              </span>
            )}
          </button>
        </div>

        {/* Right Side: Active Shell Indicator + VS Code Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {runnablePackages.length > 0 && (
            <button
              type="button"
              onClick={() => void handleRunProject()}
              disabled={engineMode !== "webcontainer" || !currentRunScript || projectRunState.status === "installing"}
              title="تثبيت اعتماديات المشروع وتشغيل الموقع"
              className="flex items-center gap-1 rounded bg-emerald-600/20 px-2 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-600/35 cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              {projectRunState.status === "installing" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Play className="h-3 w-3" />
              )}
              <span className="hidden sm:inline">تشغيل الموقع</span>
            </button>
          )}
          {/* Active Shell Profile Pill */}
          <div className="hidden md:flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#22222a] text-[10px] font-mono text-neutral-300 mr-1">
            {engineMode === "booting" ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
                <span>booting...</span>
              </>
            ) : engineMode === "webcontainer" ? (
              <>
                <TerminalIcon className="w-3 h-3 text-emerald-400" />
                <span>jsh (Node.js)</span>
              </>
            ) : (
              <>
                <TerminalIcon className="w-3 h-3 text-cyan-400" />
                <span>bash</span>
              </>
            )}
          </div>

          {engineMode === "webcontainer" && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void handleSyncToEditorAndPush(false)}
              title="Sync Container Files to Editor"
              className="p-1.5 rounded hover:bg-[#2a2a34] text-neutral-400 hover:text-cyan-300 cursor-pointer transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            </button>
          )}

          <button
            type="button"
            disabled={isSyncing}
            onClick={() => void handleSyncToEditorAndPush(true)}
            title="Push Project to GitHub (Public / Private)"
            className="flex items-center gap-1 px-2 py-1 rounded bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/35 text-violet-200 text-[10px] font-medium cursor-pointer transition-colors"
          >
            <GitBranch className="w-3 h-3 text-violet-300" />
            <span className="hidden sm:inline">Git Push</span>
          </button>

          <button
            type="button"
            onClick={handleClearActive}
            title="Clear Terminal"
            className="p-1.5 rounded hover:bg-[#2a2a34] text-neutral-400 hover:text-white cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsMaximized((m) => !m)}
            title={isMaximized ? "Restore Panel Size" : "Maximize Panel Size"}
            className="p-1.5 rounded hover:bg-[#2a2a34] text-neutral-400 hover:text-white cursor-pointer transition-colors"
          >
            {isMaximized ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Close Panel"
            aria-label="Close Panel"
            className="p-1.5 rounded hover:bg-[#2a2a34] text-neutral-400 hover:text-white cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Panel Body */}
      <div className="flex-1 min-h-0 relative overflow-hidden bg-[#141418] text-left" dir="ltr">
        {/* TERMINAL TAB — Always mounted so shell session stays alive across tab switches */}
        <div
          ref={containerRef}
          onClick={() => termRef.current?.focus()}
          dir="ltr"
          style={{ textAlign: "left", direction: "ltr" }}
          className={`w-full h-full px-3 py-2 cursor-text text-left ${
            activeTab === "terminal" ? "block" : "hidden"
          }`}
        />

        {/* PROBLEMS TAB — Live Static Diagnostics + Runtime Errors */}
        {activeTab === "problems" && (
          <div className="w-full h-full p-3 overflow-y-auto font-mono text-xs space-y-1.5 text-left" dir="ltr">
            {staticProblems.length === 0 && consoleLogs.filter((l) => l.type === "error" || l.type === "warn").length === 0 ? (
              <div className="text-emerald-400/80 text-xs flex items-center gap-2">
                <span>✔</span>
                <span>No problems detected across {files.length} workspace file(s).</span>
              </div>
            ) : (
              <>
                {staticProblems.map((prob, idx) => (
                  <button
                    key={`static-${idx}`}
                    type="button"
                    onClick={() => onSelectFile?.(prob.file)}
                    className={`w-full text-left flex items-start gap-2 px-2.5 py-1.5 rounded bg-[#1c1c22] hover:bg-[#25252e] cursor-pointer transition-colors ${
                      prob.severity === "error" ? "text-red-400" : "text-amber-300"
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span className="flex-1 break-words">{prob.message}</span>
                    <span className="text-[10px] text-neutral-400 shrink-0">
                      {prob.file}:{prob.line}
                    </span>
                  </button>
                ))}
                {consoleLogs
                  .filter((l) => l.type === "error" || l.type === "warn")
                  .map((log, idx) => (
                    <div
                      key={`rt-${idx}`}
                      className={`flex items-start gap-2 px-2.5 py-1.5 rounded bg-[#1c1c22] ${
                        log.type === "error" ? "text-red-400" : "text-amber-300"
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span className="whitespace-pre-wrap break-words flex-1">{log.text}</span>
                      <span className="text-[10px] text-neutral-500 shrink-0">{log.time}</span>
                    </div>
                  ))}
              </>
            )}
          </div>
        )}

        {/* OUTPUT TAB (Python / Preview Console Logs) */}
        {activeTab === "output" && (
          <div className="w-full h-full p-3 overflow-y-auto font-mono text-xs space-y-1 text-left" dir="ltr">
            {consoleLogs.length === 0 ? (
              <div className="text-neutral-400 text-xs space-y-2">
                <div>Output channel is ready. Run your project or Python code to see live logs here.</div>
                {onRunPython && files.some((f) => f.name.endsWith(".py")) && (
                  <button
                    type="button"
                    onClick={onRunPython}
                    className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[11px] font-bold cursor-pointer"
                  >
                    🐍 Run Python Now
                  </button>
                )}
              </div>
            ) : (
              consoleLogs.map((log, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2 leading-relaxed text-left ${
                    log.type === "error"
                      ? "text-red-400"
                      : log.type === "warn"
                      ? "text-amber-300"
                      : log.type === "cmd"
                      ? "text-emerald-400"
                      : log.type === "info"
                      ? "text-cyan-300"
                      : "text-neutral-200"
                  }`}
                >
                  <span className="text-[10px] text-neutral-600 shrink-0">[{log.time}]</span>
                  <span className="whitespace-pre-wrap break-words">{log.text}</span>
                </div>
              ))
            )}
          </div>
        )}

        {/* PORTS TAB — Live Server (Go Live :5500) + WebContainer Dev Ports */}
        {activeTab === "ports" && (
          <div className="w-full h-full p-3 overflow-y-auto font-mono text-xs text-left space-y-3" dir="ltr">
            {runnablePackages.length > 0 && (
              <section className="rounded border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-2" dir="rtl">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-neutral-300 text-[11px]" htmlFor="studio-package-root">
                    مجلد المشروع
                  </label>
                  <select
                    id="studio-package-root"
                    value={selectedRunnablePackage?.path || ""}
                    onChange={(event) => {
                      const nextPackage = runnablePackages.find((pkg) => pkg.path === event.target.value);
                      setSelectedPackagePath(event.target.value);
                      setSelectedRunScript(nextPackage ? getDefaultRunScript(nextPackage.scripts) : "");
                    }}
                    className="min-w-0 flex-1 rounded border border-[#3a3a44] bg-[#1c1c22] px-2 py-1 text-[11px] text-neutral-100"
                  >
                    {runnablePackages.map((pkg) => (
                      <option key={pkg.path} value={pkg.path}>
                        {pkg.cwd || "جذر المشروع"}
                      </option>
                    ))}
                  </select>
                  <label className="text-neutral-300 text-[11px]" htmlFor="studio-run-script">
                    أمر التشغيل
                  </label>
                  <select
                    id="studio-run-script"
                    value={currentRunScript}
                    onChange={(event) => setSelectedRunScript(event.target.value)}
                    className="rounded border border-[#3a3a44] bg-[#1c1c22] px-2 py-1 text-[11px] text-neutral-100"
                  >
                    <option value="">اختر سكربت</option>
                    {Object.keys(selectedRunnablePackage?.scripts || {}).map((script) => (
                      <option key={script} value={script}>
                        {script}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleRunProject()}
                    disabled={engineMode !== "webcontainer" || !currentRunScript || projectRunState.status === "installing"}
                    className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {projectRunState.status === "installing" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    تثبيت وتشغيل الموقع
                  </button>
                </div>
                {projectRunState.message && (
                  <p
                    className={`text-[11px] ${
                      projectRunState.status === "error"
                        ? "text-red-300"
                        : projectRunState.status === "running" || projectRunState.status === "complete"
                          ? "text-emerald-300"
                          : "text-neutral-400"
                    }`}
                  >
                    {projectRunState.message}
                  </p>
                )}
                {engineMode === "interactive" && (
                  <p className="text-[11px] text-amber-300">
                    يلزم فتح الموقع عبر localhost أو HTTPS مع عزل المتصفح لتشغيل npm.
                  </p>
                )}
              </section>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-400 text-[11px]">
                Forwarded Ports & Live Browser Preview
              </span>
              {onGoLive && (
                <button
                  type="button"
                  onClick={onGoLive}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{isGoLiveActive ? "Open Port :5500 in Browser ↗" : "Start Go Live (:5500)"}</span>
                </button>
              )}
            </div>

            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#27272e] text-neutral-400">
                  <th className="py-1.5 pr-4">Port</th>
                  <th className="py-1.5 pr-4">Label / Address</th>
                  <th className="py-1.5 pr-4">Status</th>
                  <th className="py-1.5">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#1f1f26] text-neutral-200">
                  <td className="py-2 pr-4 text-emerald-400 font-bold">5500</td>
                  <td className="py-2 pr-4 text-neutral-200">FGOM21 Live Server ({projectName})</td>
                  <td className="py-2 pr-4">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isGoLiveActive ? "bg-emerald-500/20 text-emerald-300" : "bg-neutral-800 text-neutral-400"}`}>
                      {isGoLiveActive ? "Running ●" : "Ready"}
                    </span>
                  </td>
                  <td className="py-2">
                    {onGoLive && (
                      <button
                        type="button"
                        onClick={onGoLive}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 cursor-pointer"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </td>
                </tr>
                {liveServers.map((srv) => (
                  <tr key={srv.port} className="border-b border-[#1f1f26] text-neutral-200">
                    <td className="py-2 pr-4 text-emerald-400 font-bold">{srv.port}</td>
                    <td className="py-2 pr-4 text-cyan-300 truncate max-w-[260px]">{srv.url}</td>
                    <td className="py-2 pr-4">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                        WebContainer ●
                      </span>
                    </td>
                    <td className="py-2">
                      <a
                        href={srv.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
