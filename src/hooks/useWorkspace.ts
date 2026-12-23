import { useCallback, useEffect, useState } from "react";
import { type Workspace, type WorkspaceFile } from "../agent/workspace";

export function useWorkspace(workspace: Workspace) {
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [storageError, setStorageError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    let version = 0;
    let location = workspace.folderName;
    const refresh = () => {
      const current = ++version;
      if (location !== workspace.folderName) {
        location = workspace.folderName;
        setFiles([]); setSelected(null); setLoaded(false);
      }
      workspace.list().then((list) => {
        if (!alive || version !== current) return;
        setStorageError(false);
        setFiles(list);
        setLoaded(true);
        setSelected((prev) => (prev && list.some((f) => f.path === prev) ? prev : list[0]?.path ?? null));
      }).catch(() => { if (alive && version === current) { setLoaded(true); setStorageError(true); } });
    };
    refresh();
    const off = workspace.subscribe(refresh);
    return () => { alive = false; off(); };
  }, [workspace]);

  const remove = useCallback(async (path: string) => { await workspace.remove(path); }, [workspace]);
  const clear = useCallback(async () => { await workspace.clear(); }, [workspace]);
  const current = files.find((f) => f.path === selected) ?? null;

  return { files, selected, setSelected, current, loaded, storageError, remove, clear };
}
