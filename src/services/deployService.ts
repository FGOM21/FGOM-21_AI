import JSZip from "jszip";

export type DeployProvider = "puter" | "netlify" | "cloudflare" | "fgom21";

export type DeployStage = "idle" | "bundling" | "uploading" | "activating" | "live" | "error";

export interface DeployRequest {
  provider: DeployProvider;
  title: string;
  previewHtml: string;
  files: Array<{ path: string; content: string }>;
  existingSubdomain?: string;
  existingSiteId?: string;
  apiToken?: string;
  cloudflareAccountId?: string;
  onProgress?: (stage: DeployStage, percent: number, label: string) => void;
}

export interface DeployResult {
  url: string;
  provider: DeployProvider;
  siteId?: string;
  subdomain?: string;
  deployedAt: number;
}

declare global {
  interface Window {
    puter?: any;
  }
}

function slugifyProjectName(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 22);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base || "fgom21-app"}-${rand}`;
}

async function ensurePuterLoaded(): Promise<any> {
  if (typeof window === "undefined") throw new Error("Browser environment required.");
  if (window.puter?.hosting) return window.puter;

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src*="js.puter.com"]');
    if (existing) {
      if (window.puter) return resolve();
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("تعذّر تحميل مكتبة Puter.js")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://js.puter.com/v2/";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("تعذّر تحميل مكتبة Puter.js من الشبكة."));
    document.head.appendChild(script);
  });

  if (!window.puter?.hosting) {
    throw new Error("خدمة Puter.js Hosting غير جاهزة حالياً.");
  }
  return window.puter;
}

export async function buildProductionZipBlob(
  title: string,
  previewHtml: string,
  files: Array<{ path: string; content: string }>
): Promise<Blob> {
  const zip = new JSZip();
  zip.file("index.html", previewHtml);
  for (const f of files) {
    if (!f?.path || f.path === "index.html") continue;
    zip.file(f.path, f.content || "");
  }
  if (!files.some((f) => f.path.toLowerCase() === "readme.md")) {
    zip.file(
      "README.md",
      `# ${title}\n\nBuilt with **FGOM21 Smart App Builder**.\n\n## Run Locally\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`
    );
  }
  return zip.generateAsync({ type: "blob" });
}

async function deployViaPuter(req: DeployRequest): Promise<DeployResult> {
  req.onProgress?.("bundling", 25, "تجهيز ملفات الإنتاج وتحميل محرك Puter.js...");
  const puter = await ensurePuterLoaded();

  const subdomain = req.existingSubdomain || slugifyProjectName(req.title);
  const dirName = `fgom21_site_${subdomain}`;

  req.onProgress?.("uploading", 62, "رفع ملفات الموقع إلى استضافة Puter السحابية...");
  try {
    await puter.fs.mkdir(dirName, { overwrite: true });
  } catch (_) {}
  await puter.fs.write(`${dirName}/index.html`, req.previewHtml, { overwrite: true });

  req.onProgress?.("activating", 88, "تفعيل الرابط العام 24/7...");
  let site: any = null;
  try {
    site = await puter.hosting.update(subdomain, dirName);
  } catch (_) {
    site = await puter.hosting.create(subdomain, dirName);
  }

  const finalSub = site?.subdomain || subdomain;
  return {
    url: `https://${finalSub}.puter.site`,
    provider: "puter",
    subdomain: finalSub,
    deployedAt: Date.now(),
  };
}

async function deployViaNetlify(req: DeployRequest): Promise<DeployResult> {
  const token = (req.apiToken || "").trim();
  if (!token) throw new Error("يرجى إدخال Netlify Personal Access Token أولاً.");

  req.onProgress?.("bundling", 25, "ضغط ملفات المشروع كحزمة إنتاج (.zip)...");
  const zipBlob = await buildProductionZipBlob(req.title, req.previewHtml, req.files);

  let siteId = req.existingSiteId || "";
  let siteUrl = "";

  if (!siteId) {
    req.onProgress?.("uploading", 50, "إنشاء موقع جديد على Netlify...");
    const createRes = await fetch("https://api.netlify.com/api/v1/sites", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: slugifyProjectName(req.title) }),
    });
    if (!createRes.ok) {
      const errTxt = await createRes.text().catch(() => "");
      throw new Error(`فشل إنشاء موقع Netlify (${createRes.status}): ${errTxt.slice(0, 120)}`);
    }
    const created: any = await createRes.json();
    siteId = created.id;
    siteUrl = created.ssl_url || created.url || `https://${created.subdomain}.netlify.app`;
  }

  req.onProgress?.("uploading", 74, "رفع حزمة الإنتاج إلى Netlify CDN...");
  const deployRes = await fetch(`https://api.netlify.com/api/v1/sites/${siteId}/deploys`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/zip",
    },
    body: zipBlob,
  });
  if (!deployRes.ok) {
    const errTxt = await deployRes.text().catch(() => "");
    throw new Error(`فشل الرفع إلى Netlify (${deployRes.status}): ${errTxt.slice(0, 120)}`);
  }
  const deployed: any = await deployRes.json();
  req.onProgress?.("activating", 95, "تفعيل شهادة SSL والرابط المباشر 24/7...");

  return {
    url: deployed.ssl_url || deployed.deploy_ssl_url || siteUrl,
    provider: "netlify",
    siteId,
    deployedAt: Date.now(),
  };
}

async function deployViaCloudflare(req: DeployRequest): Promise<DeployResult> {
  const token = (req.apiToken || "").trim();
  const accountId = (req.cloudflareAccountId || "").trim();
  if (!token || !accountId) {
    throw new Error("يرجى إدخال Cloudflare Account ID و API Token أولاً.");
  }

  req.onProgress?.("bundling", 30, "تجهيز ملفات الإنتاج لـ Cloudflare Pages...");
  const projectName = req.existingSubdomain || slugifyProjectName(req.title);

  req.onProgress?.("uploading", 65, "رفع المشروع عبر خادم النشر إلى Cloudflare Pages...");
  const resp = await fetch("/api/appbuilder/deploy/cloudflare", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      accountId,
      apiToken: token,
      projectName,
      html: req.previewHtml,
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.url) {
    throw new Error(data?.error || "تعذّر النشر على Cloudflare Pages، تأكد من صلاحية التوكن.");
  }

  req.onProgress?.("activating", 95, "تفعيل رابط pages.dev 24/7...");
  return {
    url: data.url,
    provider: "cloudflare",
    subdomain: projectName,
    deployedAt: Date.now(),
  };
}

async function deployViaFgom21Live(req: DeployRequest): Promise<DeployResult> {
  req.onProgress?.("bundling", 30, "تجهيز ملفات الإنتاج...");
  req.onProgress?.("uploading", 65, "الرفع إلى خادم FGOM21 المباشر...");
  const resp = await fetch("/api/appbuilder/publish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: req.title, html: req.previewHtml }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.url) {
    throw new Error(data?.error || "تعذّر إصدار الرابط المباشر.");
  }
  req.onProgress?.("activating", 95, "تفعيل الرابط المباشر...");
  return {
    url: data.url,
    provider: "fgom21",
    siteId: data.id,
    deployedAt: Date.now(),
  };
}

export async function deployProjectLive(req: DeployRequest): Promise<DeployResult> {
  if (req.provider === "puter") {
    try {
      const res = await deployViaPuter(req);
      req.onProgress?.("live", 100, "تم النشر بنجاح على Puter 24/7!");
      return res;
    } catch (puterErr: any) {
      // Graceful fallback to FGOM21 Live if Puter popup is blocked or unavailable
      req.onProgress?.("uploading", 70, "جاري التحويل التلقائي لخادم FGOM21 المباشر...");
      const fallback = await deployViaFgom21Live(req);
      req.onProgress?.("live", 100, "تم النشر بنجاح!");
      return fallback;
    }
  }
  if (req.provider === "netlify") {
    const res = await deployViaNetlify(req);
    req.onProgress?.("live", 100, "تم النشر بنجاح على Netlify 24/7!");
    return res;
  }
  if (req.provider === "cloudflare") {
    const res = await deployViaCloudflare(req);
    req.onProgress?.("live", 100, "تم النشر بنجاح على Cloudflare Pages 24/7!");
    return res;
  }
  const res = await deployViaFgom21Live(req);
  req.onProgress?.("live", 100, "تم النشر بنجاح!");
  return res;
}
