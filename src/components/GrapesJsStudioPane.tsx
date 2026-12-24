import React, { useEffect, useRef } from "react";
import grapesjs, { Editor } from "grapesjs";
import "grapesjs/dist/css/grapes.min.css";
import gjsPresetWebpage from "grapesjs-preset-webpage";
import gjsBlocksBasic from "grapesjs-blocks-basic";

export const GrapesJsStudioPane: React.FC<{ reloadKey: number }> = ({ reloadKey }) => {
  const gjsContainerRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<Editor | null>(null);

  useEffect(() => {
    const container = gjsContainerRef.current;
    if (!container) return;

    const editor = grapesjs.init({
      container,
      height: "100%",
      width: "100%",
      fromElement: false,
      storageManager: {
        type: "local",
        autosave: true,
        autoload: true,
        id: "gjs_",
      },
      plugins: [gjsBlocksBasic, gjsPresetWebpage],
      pluginsOpts: {
        [gjsBlocksBasic as unknown as string]: { flexGrid: true },
        [gjsPresetWebpage as unknown as string]: {},
      },
    });

    editorRef.current = editor;
    return () => {
      try {
        editor.destroy();
      } catch {}
      editorRef.current = null;
    };
  }, [reloadKey]);

  return (
    <div id="gjs-official-host" className="flex-1 w-full h-full min-h-0 overflow-hidden">
      <div key={reloadKey} ref={gjsContainerRef} className="w-full h-full" />
    </div>
  );
};
