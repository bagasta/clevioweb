"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

interface AddKnowledgeDialogProps {
  agentId: string;
  onUploaded?: () => void;
  triggerLabel?: string;
  triggerClassName?: string;
  triggerVariant?: ButtonProps["variant"];
  triggerSize?: ButtonProps["size"];
}

const MAX_FILES = 10;
const MAX_SIZE = 20 * 1024 * 1024;

export function AddKnowledgeDialog({
  agentId,
  onUploaded,
  triggerLabel = "Add knowledge",
  triggerClassName,
  triggerVariant = "outline",
  triggerSize = "sm",
}: AddKnowledgeDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length > MAX_FILES) {
      toast.error(`Maksimal ${MAX_FILES} file.`); // validation message
      return;
    }

    for (const file of files) {
      if (file.size > MAX_SIZE) {
        toast.error(`File ${file.name} melebihi 20MB.`);
        return;
      }
    }

    setSelectedFiles(files);
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedFiles.length === 0) {
      toast.error("Pilih minimal satu file.");
      return;
    }

    const formData = new FormData();
    selectedFiles.forEach((file) => {
      formData.append("file", file);
    });

    setIsUploading(true);
    setProgress(5);

    try {
      await uploadWithProgress(`/api/agents/${agentId}/documents`, formData, setProgress);
      toast.success("Pengetahuan berhasil ditambahkan.");
      setSelectedFiles([]);
      setProgress(100);
      onUploaded?.();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gagal mengunggah dokumen.";
      toast.error(message);
    } finally {
      setIsUploading(false);
      setTimeout(() => setProgress(0), 600);
    }
  }

  function resetState() {
    setOpen(false);
    setSelectedFiles([]);
    setProgress(0);
    setIsUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <Dialog open={open} onOpenChange={(state) => (state ? setOpen(state) : resetState())}>
      <DialogTrigger asChild>
        <Button
          variant={triggerVariant}
          size={triggerSize}
          className={triggerClassName}
        >
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tambahkan pengetahuan</DialogTitle>
          <DialogDescription>
            Unggah maksimal 10 file (hingga 20MB per file) untuk melatih agent.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleUpload}>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.txt,.md,.csv,.xlsx,.xls"
            onChange={handleFileChange}
          />
          {selectedFiles.length > 0 ? (
            <div className="rounded-lg border border-muted p-3 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">
                {selectedFiles.length} file dipilih
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                {selectedFiles.map((file) => (
                  <li key={file.name}>
                    {file.name} &middot; {Math.round(file.size / 1024)} KB
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {isUploading ? (
            <div className="space-y-2">
              <Progress value={progress} />
              <p className="text-xs text-muted-foreground">
                Mengunggah... {progress}%
              </p>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={isUploading || selectedFiles.length === 0}>
              {isUploading ? "Mengunggah..." : "Mulai unggah"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function uploadWithProgress(
  url: string,
  data: FormData,
  onProgress: (value: number) => void,
) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);

    xhr.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) {
        return;
      }
      const percent = Math.round((event.loaded / event.total) * 100);
      onProgress(percent);
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const result = JSON.parse(xhr.responseText);
          resolve(result);
        } catch {
          resolve(undefined);
        }
      } else {
        reject(new Error("Unggahan gagal."));
      }
    });

    xhr.addEventListener("error", () => {
      reject(new Error("Terjadi kesalahan jaringan."));
    });

    xhr.send(data);
  });
}
