import React, { useRef } from "react";
import { Upload, FileCode, X, Eye, Sparkles, ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import { CodeFile } from "../types";
import { detectLanguage, readFileAsCodeFile, formatFileSize } from "../utils/fileParser";
import { readProjectUpload } from "../utils/projectFiles";

const MAX_FILES = 50;
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;
const MAX_PROJECT_TEXT_SIZE = 100_000;
const IMAGE_MIME_TYPES: Record<string, string> = {
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

interface FileUploadAreaProps {
  files: CodeFile[];
  onFilesChange: (files: CodeFile[]) => void;
  onPreviewFile: (file: CodeFile) => void;
  onInstantAnalyze: () => void;
  disabled?: boolean;
  language?: "ar" | "en";
  compact?: boolean;
  triggerRef?: React.MutableRefObject<(() => void) | null>;
}

export const FileUploadArea: React.FC<FileUploadAreaProps> = ({
  files,
  onFilesChange,
  onPreviewFile,
  onInstantAnalyze,
  disabled = false,
  language = "ar",
  compact = false,
  triggerRef,
}) => {
  const isEn = language === "en";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const filesListRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [uploadMessage, setUploadMessage] = React.useState("");
  const [uploadError, setUploadError] = React.useState("");

  React.useEffect(() => {
    if (triggerRef) {
      triggerRef.current = () => {
        if (!disabled && !isProcessing) {
          fileInputRef.current?.click();
        }
      };
    }
    return () => {
      if (triggerRef) triggerRef.current = null;
    };
  }, [triggerRef, disabled, isProcessing]);

  const scrollFiles = (direction: "previous" | "next") => {
    const list = filesListRef.current;
    if (!list) return;

    list.scrollBy({
      left: direction === "next" ? -list.clientWidth * 0.75 : list.clientWidth * 0.75,
      behavior: "smooth",
    });
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList) return;
    setUploadMessage("");
    setUploadError("");
    const remainingSlots = MAX_FILES - files.length;
    if (remainingSlots <= 0) {
      setUploadError(`وصلت إلى الحد الأعلى وهو ${MAX_FILES} ملفاً.`);
      return;
    }

    const selectedFiles = Array.from(fileList);
    const zipFiles = selectedFiles.filter((file) => /\.zip$/i.test(file.name));
    if (zipFiles.length > 0) {
      if (zipFiles.length !== 1 || selectedFiles.length !== 1) {
        setUploadError("ارفع ملف ZIP واحداً في كل مرة، من دون تحديد ملفات أخرى معه.");
        return;
      }

      setIsProcessing(true);
      try {
        const projectFiles = await readProjectUpload(zipFiles, { maxFiles: remainingSlots });
        const parsedFiles: CodeFile[] = [];
        let omittedBinaryFiles = 0;
        let totalTextSize = 0;

        for (const projectFile of projectFiles) {
          if (projectFile.encoding === "utf8") {
            totalTextSize += projectFile.content.length;
            if (totalTextSize > MAX_PROJECT_TEXT_SIZE) {
              throw new Error("محتوى المشروع النصي يتجاوز 100 ألف حرف. قلّل ملفات ZIP ثم أعد رفعه حتى يتمكن الذكاء الاصطناعي من تحليله.");
            }
            parsedFiles.push({
              id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
              name: projectFile.path,
              content: projectFile.content,
              size: projectFile.size,
              lines: projectFile.content.split(/\r\n|\r|\n/).length,
              language: detectLanguage(projectFile.path),
            });
            continue;
          }

          const extension = projectFile.path.split(".").pop()?.toLowerCase() || "";
          const mimeType = IMAGE_MIME_TYPES[extension];
          if (!mimeType) {
            omittedBinaryFiles += 1;
            continue;
          }

          parsedFiles.push({
            id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
            name: projectFile.path,
            content: `[صورة مرفقة من المشروع: ${projectFile.path}]`,
            size: projectFile.size,
            lines: 1,
            language: "image",
            isImage: true,
            dataUrl: `data:${mimeType};base64,${projectFile.content}`,
            mimeType,
          });
        }

        if (parsedFiles.length === 0) {
          throw new Error("لم أجد ملفات نصية أو صوراً مدعومة داخل ملف ZIP.");
        }
        onFilesChange([...files, ...parsedFiles]);
        setUploadMessage(
          `تم تحميل ${parsedFiles.length} ملفاً لمساعدة الذكاء الاصطناعي.${omittedBinaryFiles ? ` تم تجاهل ${omittedBinaryFiles} ملفاً ثنائياً غير مدعوم.` : ""}`
        );
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : "تعذرت قراءة ملف ZIP.");
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    const filesToProcess = selectedFiles.slice(0, remainingSlots);
    const parsedFiles: CodeFile[] = [];
    const errors: string[] = [];

    if (filesToProcess.length < selectedFiles.length) {
      errors.push(`تم قبول أول ${remainingSlots} ملفات فقط لإبقاء العدد ضمن الحد المسموح.`);
    }

    for (const f of filesToProcess) {
      if (f.size > MAX_FILE_SIZE_BYTES) {
        errors.push(`${f.name}: يتجاوز الحجم الفردي المسموح وهو 2 ميغابايت.`);
        continue;
      }
      try {
        const parsed = await readFileAsCodeFile(f);
        parsedFiles.push(parsed);
      } catch (err) {
        console.error("Error reading file:", err);
        errors.push(`تعذرت قراءة الملف ${f.name}.`);
      }
    }

    if (parsedFiles.length > 0) {
      onFilesChange([...files, ...parsedFiles]);
    }
    if (errors.length > 0) setUploadError(errors.join(" "));
    else if (parsedFiles.length > 0) setUploadMessage(`تم تحميل ${parsedFiles.length} ملفاً لمساعدة الذكاء الاصطناعي.`);
  };

  const handleRemove = (id: string) => {
    onFilesChange(files.filter((f) => f.id !== id));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled && files.length < MAX_FILES) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!disabled && e.dataTransfer.files) {
      handleFilesSelected(e.dataTransfer.files);
    }
  };

  return (
    <div className="w-full space-y-2" dir={isEn ? "ltr" : "rtl"}>
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        accept=".zip,.png,.jpg,.jpeg,.webp,.gif,.svg,.py,.js,.jsx,.ts,.tsx,.html,.css,.scss,.json,.sql,.cpp,.c,.h,.hpp,.java,.go,.rs,.php,.rb,.sh,.yaml,.yml,.md,.txt,image/*"
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Upload button when no files are attached (hidden in compact '+' button mode) */}
      {files.length === 0 ? (
        compact ? (
          isProcessing ? (
            <div className="flex items-center gap-2 px-2 py-1 text-xs text-emerald-300">
              <LoaderCircle className="h-4 w-4 animate-spin text-[#00E676]" />
              <span>{isEn ? "Loading project files..." : "جارٍ تحميل ملفات المشروع..."}</span>
            </div>
          ) : null
        ) : (
        <button
          type="button"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !disabled && !isProcessing && fileInputRef.current?.click()}
          className={`flex w-full items-center justify-between gap-3 rounded-xl border border-dashed px-3 py-2 sm:px-3.5 sm:py-2.5 ${isEn ? "text-left" : "text-right"} text-xs transition-all ${
            isDragging
              ? "border-emerald-500 bg-emerald-500/10 text-emerald-300"
              : "border-neutral-800 bg-neutral-900/60 text-neutral-400 hover:border-emerald-500/50 hover:bg-neutral-900"
          }`}
          disabled={disabled || isProcessing}
          aria-label={isEn ? "Upload project files or ZIP for AI analysis" : "تحميل ملفات المشروع أو ZIP لمساعدة الذكاء الاصطناعي"}
        >
          <div className="flex min-w-0 items-center gap-3">
            {isProcessing ? (
              <LoaderCircle className="h-5 w-5 shrink-0 animate-spin text-[#00E676]" />
            ) : (
              <Upload className="h-5 w-5 shrink-0 text-[#00E676]" />
            )}
            <span className="min-w-0">
              <span className="block font-extrabold text-[11px] text-neutral-200 sm:text-xs">
                {isProcessing
                  ? isEn ? "Loading project files..." : "جارٍ تحميل ملفات المشروع..."
                  : isEn ? "Upload project files or ZIP" : "تحميل ملفات المشروع أو ZIP"}
              </span>
              <span className="mt-0.5 hidden sm:block text-[10px] text-neutral-500">
                {isEn
                  ? "Attach code files, images, or a ZIP archive for instant AI analysis"
                  : "ارفع ملفاتك عشان الذكاء الاصطناعي يحللها ويساعدك"}
              </span>
            </span>
          </div>
          <span dir="ltr" className="shrink-0 rounded-md bg-neutral-800 px-2 py-1 text-[9px] font-bold text-neutral-400 whitespace-nowrap">
            ZIP · 15MB · 50
          </span>
        </button>
        )
      ) : (
        /* Attached files container: COMPACT HORIZONTAL SCROLLBAR (العرض) */
        <div className="bg-[#121214] border border-neutral-800/90 rounded-2xl p-2.5 space-y-2 shadow-md">
          {/* Header info */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400 px-0.5">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-[#00E676] font-bold text-xs">📁</span>
              <span className="font-extrabold text-neutral-200 text-[11px]">
                {isEn ? `Attached Files (${files.length}/${MAX_FILES})` : `الملفات المرفقة (${files.length}/${MAX_FILES})`}
              </span>
              <span className="text-[10px] text-neutral-500 hidden sm:inline">
                {isEn ? "Scroll to browse files" : "حرّك لاستعراض الملفات"}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <div className="hidden sm:flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollFiles("previous")}
                  disabled={files.length < 2}
                  aria-label="عرض الملفات السابقة"
                  title="عرض الملفات السابقة"
                  className="rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollFiles("next")}
                  disabled={files.length < 2}
                  aria-label="عرض الملفات التالية"
                  title="عرض الملفات التالية"
                  className="rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={onInstantAnalyze}
                disabled={disabled}
                className="text-[#00E676] bg-emerald-500/10 border border-emerald-500/25 hover:bg-emerald-500/20 px-2 py-1 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Sparkles className="w-3 h-3 text-[#00E676] shrink-0" />
                <span>{isEn ? "Full Analysis" : "تحليل شامل"}</span>
              </button>

              {files.length < MAX_FILES && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-emerald-400 bg-neutral-900 border border-neutral-800 hover:border-emerald-500/40 px-2 py-1 rounded-lg font-bold text-[11px] cursor-pointer whitespace-nowrap transition-colors"
                >
                  {isEn ? "+ Add" : "+ إضافة"}
                </button>
              )}

              <button
                type="button"
                onClick={() => onFilesChange([])}
                className="text-neutral-400 hover:text-red-400 bg-neutral-900 border border-neutral-800 hover:border-red-500/30 px-2 py-1 rounded-lg font-bold text-[11px] cursor-pointer whitespace-nowrap transition-colors"
              >
                {isEn ? "Clear" : "مسح"}
              </button>
            </div>
          </div>

          {/* ⚡ HORIZONTAL SCROLLABLE CAROUSEL (عرض أفقي مدمج لا يغطي الشات) */}
          <div
            ref={filesListRef}
            className="flex items-center gap-2 overflow-x-auto py-0.5 px-0.5 no-scrollbar scroll-smooth max-h-24 snap-x snap-mandatory"
          >
            {files.map((file) => (
              <div
                key={file.id}
                className={`flex items-center gap-2.5 p-2 rounded-xl bg-[#18181c] border border-neutral-800/90 text-xs shrink-0 shadow-xs group snap-start transition-transform duration-200 hover:-translate-y-0.5 hover:border-emerald-500/30 ${
                  files.length === 1 ? "w-full sm:w-64" : "w-56 sm:w-60"
                }`}
              >
                {/* Thumbnail / Icon */}
                <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[#00E676] flex items-center justify-center shrink-0 overflow-hidden">
                  {file.isImage && file.dataUrl ? (
                    <img
                      src={file.dataUrl}
                      alt={file.name}
                      className="w-full h-full object-cover rounded-lg"
                    />
                  ) : (
                    <FileCode className="w-4 h-4 text-[#00E676]" />
                  )}
                </div>

                {/* File details */}
                <div className={`min-w-0 flex-1 ${isEn ? "text-left" : "text-right"}`}>
                  <p dir="ltr" className={`font-mono text-neutral-100 truncate text-[11px] font-bold ${isEn ? "text-left" : "text-right"}`} title={file.name}>
                    {file.name}
                  </p>
                  <p className="text-[10px] text-neutral-400 font-sans truncate">
                    {file.isImage ? (isEn ? "Design Image" : "صورة تصميم") : file.language.toUpperCase()} • {formatFileSize(file.size)}
                  </p>
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPreviewFile(file)}
                    title={isEn ? "Preview file" : "معاينة الملف"}
                    className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(file.id)}
                    title={isEn ? "Remove" : "إزالة"}
                    className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {uploadMessage && <p role="status" className="px-1 text-[11px] text-emerald-300">{uploadMessage}</p>}
      {uploadError && <p role="alert" className="px-1 text-[11px] leading-relaxed text-red-300">{uploadError}</p>}
    </div>
  );
};
