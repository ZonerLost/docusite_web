import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import NotesModal from "@/components/modals/NotesModal";
import AddNotesModal from "@/components/modals/AddNotesModal";
import AddPicturesWithNotesModal from "@/components/modals/AddPicturesWithNotesModal";
import ReportMetaModal from "@/components/modals/ReportMetaModal";
import DocumentViewerHeader from "@/components/project/DocumentViewerHeader";
import DocumentViewer from "@/components/project/DocumentViewer";
import { cn } from "@/lib/utils";
import { useProjectFiles } from "@/hooks/useProjectFiles";
import { useProjectFileUrl } from "@/hooks/useProjectFileUrl";
import useProjectFilePhotos from "@/hooks/useProjectFilePhotos";
import { useProjectSessionState } from "@/hooks/projects/useProjectSessionState";
import { useProjectNotes } from "@/hooks/projects/useProjectNotes";
import { useSearchHighlights } from "@/hooks/projects/useSearchHighlights";
import { useExportProjectReport } from "@/hooks/projects/useExportProjectReport";
import type { DocumentViewerHandle } from "@/types/documentViewer";
import type { PenColor, PenSize, SelectedFile, Tool } from "@/types/project";

const TOOL_VALUES: Tool[] = [
  "select",
  "text",
  "image",
  "note",
  "highlight",
  "draw",
  "eraser",
  "rect",
  "circle",
  null,
];

const isTool = (tool: unknown): tool is Tool =>
  TOOL_VALUES.some((value) => value === tool);

type Props = {
  projectId: string;
};

export default function ProjectDetailsScreen({ projectId }: Props) {
  const { project, selectedFile, setSelectedFile } =
    useProjectSessionState(projectId);
  const { notes, addNote } = useProjectNotes(project?.id);

  const viewerContainerRef = useRef<HTMLElement | null>(null);
  const [isViewerFullscreen, setIsViewerFullscreen] = useState(false);

  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [isAddNotesOpen, setIsAddNotesOpen] = useState(false);
  const [isAddPicturesOpen, setIsAddPicturesOpen] = useState(false);
  const [isReportMetaOpen, setIsReportMetaOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"view" | "annotate">("view");
  const [selectedTool, setSelectedTool] = useState<Tool>(null);
  const [penColor, setPenColor] = useState<PenColor>("black");
  const [penSize, setPenSize] = useState<PenSize>("medium");

  const exportRef = useRef<DocumentViewerHandle | null>(null);

  const { searchQuery, searchResults, onSearchChange, navigate } =
    useSearchHighlights(exportRef);

  const { files: allFiles } = useProjectFiles(project?.id);
  const { url: fileUrl } = useProjectFileUrl(
    project?.id,
    selectedFile?.name || null,
  );
  const { photos } = useProjectFilePhotos(
    project?.id || null,
    selectedFile?.id || null,
  );

  const { exportPdf } = useExportProjectReport({
    project,
    selectedFile,
    fileUrl,
    photos,
    exportRef,
  });

  const getFullscreenElement = () => {
    if (typeof document === "undefined") return null;
    return (document.fullscreenElement ||
      (document as any).webkitFullscreenElement ||
      (document as any).msFullscreenElement ||
      null) as Element | null;
  };

  const enterViewerFullscreen = useCallback(async () => {
    const el = viewerContainerRef.current;
    if (!el) return;

    const request =
      el.requestFullscreen ||
      (el as any).webkitRequestFullscreen ||
      (el as any).msRequestFullscreen;

    if (request) {
      try {
        await request.call(el);
        return;
      } catch {}
    }

    setIsViewerFullscreen(true);
  }, []);

  const exitViewerFullscreen = useCallback(async () => {
    if (typeof document === "undefined") return;

    const exit =
      document.exitFullscreen ||
      (document as any).webkitExitFullscreen ||
      (document as any).msExitFullscreen;

    try {
      const fsEl = getFullscreenElement();
      if (fsEl && fsEl === viewerContainerRef.current && exit) {
        await exit.call(document);
      }
    } catch {}

    setIsViewerFullscreen(
      getFullscreenElement() === viewerContainerRef.current,
    );
  }, []);

  const toggleViewerFullscreen = useCallback(() => {
    const isNative = getFullscreenElement() === viewerContainerRef.current;

    if (isNative || isViewerFullscreen) {
      void exitViewerFullscreen();
      return;
    }

    void enterViewerFullscreen();
  }, [enterViewerFullscreen, exitViewerFullscreen, isViewerFullscreen]);

  // Keep local state in sync with native Fullscreen API
  useEffect(() => {
    const onChange = () =>
      setIsViewerFullscreen(
        getFullscreenElement() === viewerContainerRef.current,
      );
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange as any);
    document.addEventListener("MSFullscreenChange", onChange as any);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange as any);
      document.removeEventListener("MSFullscreenChange", onChange as any);
    };
  }, []);

  // ESC should exit CSS fallback mode (and works as a no-op helper for native mode)
  useEffect(() => {
    if (!isViewerFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") void exitViewerFullscreen();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isViewerFullscreen, exitViewerFullscreen]);

  // Prevent background scroll while in fullscreen / overlay mode
  useEffect(() => {
    if (!isViewerFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isViewerFullscreen]);

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    allFiles.forEach((f) => {
      const key = f.category || "Others";
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [allFiles]);

  const handleTabChange = useCallback((tab: "view" | "annotate") => {
    setActiveTab(tab);
  }, []);

  const handleOpenReportMeta = useCallback(() => setIsReportMetaOpen(true), []);
  const handleCloseReportMeta = useCallback(
    () => setIsReportMetaOpen(false),
    [],
  );
  const handleOpenAddNotes = useCallback(() => setIsAddNotesOpen(true), []);
  const handleCloseAddNotes = useCallback(() => setIsAddNotesOpen(false), []);
  const handleOpenAddPictures = useCallback(
    () => setIsAddPicturesOpen(true),
    [],
  );
  const handleCloseAddPictures = useCallback(
    () => setIsAddPicturesOpen(false),
    [],
  );
  const handleCloseNotes = useCallback(() => setIsNotesOpen(false), []);

  const handleUndo = useCallback(() => {
    exportRef.current?.undo();
  }, []);

  const handleRedo = useCallback(() => {
    exportRef.current?.redo();
  }, []);

  const handleHeaderCategoryClick = useCallback((name: string) => {
    exportRef.current?.openCategory?.(name);
    setActiveTab("view");
  }, []);

  const handlePenSettingsChange = useCallback(
    (cfg: { color?: PenColor; size?: PenSize }) => {
      if (cfg.color) setPenColor(cfg.color);
      if (cfg.size) setPenSize(cfg.size);
    },
    [],
  );

  const handleSelectFile = useCallback(
    (file: SelectedFile) => {
      setSelectedFile(file);
    },
    [setSelectedFile],
  );

  const handleToolSelect = useCallback((tool: Tool) => {
    if (isTool(tool)) {
      setSelectedTool(tool);
    }
  }, []);

  const handleAddPicturesWithNotes = useCallback(
    (pictures: File[], note: string) => {
      if (note.trim()) {
        addNote(note);
      }

      if (exportRef.current?.addImagesWithUpload) {
        exportRef.current.addImagesWithUpload(pictures, note);
      } else if (pictures.length > 0) {
        const picture = pictures[0];
        const reader = new FileReader();
        reader.onload = (e) => {
          const imageUrl = e.target?.result as string;
          exportRef.current?.addImageAnnotation(imageUrl, note);
        };
        reader.readAsDataURL(picture);
      }

      setIsAddPicturesOpen(false);
    },
    [addNote],
  );

  const handleAddSimpleNote = useCallback(
    (note: string) => {
      addNote(note);
      try {
        exportRef.current?.addNoteAnnotation?.(note);
        setActiveTab("annotate");
      } catch {}
      setIsAddNotesOpen(false);
    },
    [addNote],
  );

  if (!project) {
    return (
      <div className="p-4">
        <p className="text-sm text-gray-700">No project selected.</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen min-h-0 flex-col bg-gray-100 p-0">
      <section
        ref={viewerContainerRef}
        className={cn(
          "relative flex flex-1 min-h-0 flex-col",
          isViewerFullscreen ? "fixed inset-0 z-[9999] bg-white" : "",
        )}
      >
        <div className="shrink-0">
          <DocumentViewerHeader
            projectName={project.name}
            selectedFile={selectedFile}
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onExportPdf={exportPdf}
            onOpenReportMeta={handleOpenReportMeta}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            onAddNote={handleOpenAddNotes}
            onAddImageNote={handleOpenAddPictures}
            searchResults={searchResults}
            onNavigateSearch={navigate}
            selectedTool={selectedTool}
            onToolSelect={handleToolSelect}
            onUndo={handleUndo}
            onRedo={handleRedo}
            categories={categories}
            onCategoryClick={handleHeaderCategoryClick}
            penColor={penColor}
            penSize={penSize}
            onPenSettingsChange={handlePenSettingsChange}
            onOpenFullView={() =>
              exportRef.current?.openCompleteView?.() ??
              exportRef.current?.openFullScreen?.()
            }
            disableFullView={!selectedFile || !fileUrl}
            isFullscreen={isViewerFullscreen}
            onToggleFullscreen={toggleViewerFullscreen}
          />
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          <DocumentViewer
            ref={exportRef}
            project={project}
            selectedFile={selectedFile}
            notes={notes}
            selectedTool={selectedTool}
            onToolSelect={handleToolSelect}
            activeTab={activeTab}
            onAddNote={handleOpenAddNotes}
            onAddImageNote={handleOpenAddPictures}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onSelectFile={handleSelectFile}
            penColor={penColor}
            penSize={penSize}
          />
        </div>

        <NotesModal
          isOpen={isNotesOpen}
          onClose={handleCloseNotes}
          onAdd={addNote}
        />

        <AddNotesModal
          isOpen={isAddNotesOpen}
          onClose={handleCloseAddNotes}
          onAdd={handleAddSimpleNote}
        />

        <AddPicturesWithNotesModal
          isOpen={isAddPicturesOpen}
          onClose={handleCloseAddPictures}
          onAdd={handleAddPicturesWithNotes}
        />

        <ReportMetaModal
          projectId={project.id}
          isOpen={isReportMetaOpen}
          onClose={handleCloseReportMeta}
        />
      </section>
    </div>
  );
}
