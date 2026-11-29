import { useRef, useState } from "react";
import { Link } from "react-router";
import { MessageCircle, FolderPlus, Folder } from "lucide-react";
import type { Server } from "../generated/Server";
import { formatBadge, markAllRead, updateServer } from "../guilds";
import { ContextMenu } from "../ContextMenu";
import { errorMessage } from "../Modal";
import { initials } from "./DmList";

export function ServerRail({
  servers,
  activeId,
  homeActive,
  dmUnread,
  onAdd,
}: {
  servers: Server[];
  activeId?: number;
  homeActive: boolean;
  dmUnread: number;
  onAdd: () => void;
}) {
  const pill = "grid size-12 place-items-center font-semibold transition-all";
  const [folders, setFolders] = useState<Record<string, number[]>>(() => {
    try {
      return JSON.parse(localStorage.getItem("nexus-folders") ?? "{}");
    } catch {
      return {};
    }
  });
  const drag = useRef<number | null>(null);
  const [ctx, setCtx] = useState<{
    x: number;
    y: number;
    kind: "server" | "folder";
    id?: number;
    name?: string;
  } | null>(null);
  const persist = (next: Record<string, number[]>) => {
    setFolders(next);
    localStorage.setItem("nexus-folders", JSON.stringify(next));
  };
  const dropInto = (folder: string) => {
    const id = drag.current;
    if (!id) return;
    const next = { ...folders };
    for (const key of Object.keys(next)) next[key] = next[key].filter((x) => x !== id);
    if (!next[folder]) next[folder] = [];
    if (!next[folder].includes(id)) next[folder].push(id);
    persist(next);
    drag.current = null;
  };
  const unassign = () => {
    const id = drag.current;
    if (!id) return;
    const next = { ...folders };
    for (const key of Object.keys(next)) next[key] = next[key].filter((x) => x !== id);
    persist(next);
    drag.current = null;
  };
  const assigned = new Set(Object.values(folders).flat());
  const createFolder = () => {
    const name = prompt("Название папки");
    if (name && !folders[name]) persist({ ...folders, [name]: [] });
  };
  const renameServer = async (id: number) => {
    const name = prompt("Название сервера");
    if (!name) return;
    try {
      await updateServer(id, { name });
    } catch (e) {
      alert(errorMessage(e));
    }
  };
  const renameFolder = () => {
    if (!ctx?.name) return;
    const next = { ...folders };
    next[ctx.name] = next[ctx.name] ?? [];
    const name = prompt("Название папки", ctx.name);
    if (name && name !== ctx.name) {
      if (next[name]) {
        alert("Папка с таким названием уже есть");
        return;
      }
      next[name] = next[ctx.name];
      delete next[ctx.name];
      persist(next);
    }
  };
  const deleteFolder = () => {
    if (!ctx?.name) return;
    const next = { ...folders };
    for (const id of next[ctx.name] ?? []) {
      for (const key of Object.keys(next)) next[key] = next[key].filter((x) => x !== id);
    }
    delete next[ctx.name];
    persist(next);
  };
  const serverPill = (s: Server) => (
    <div
      key={s.id}
      className="relative"
      draggable
      onContextMenu={(e) => {
        e.preventDefault();
        setCtx({ x: e.clientX, y: e.clientY, kind: "server", id: s.id });
      }}
      onDragStart={() => {
        drag.current = s.id;
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const from = drag.current;
        if (!from || from === s.id) return;
        const next = { ...folders };
        for (const key of Object.keys(next)) {
          const i = next[key].indexOf(from);
          const j = next[key].indexOf(s.id);
          if (i >= 0 && j >= 0) [next[key][i], next[key][j]] = [next[key][j], next[key][i]];
        }
        persist(next);
        drag.current = null;
      }}
    >
      <Link
        to={`/channels/${s.id}`}
        title={s.name}
        aria-label={s.unreadCount ? `${s.name}, непрочитанных: ${formatBadge(s.unreadCount)}` : s.name}
        aria-current={s.id === activeId ? "page" : undefined}
        className={`nc-srv ${s.id === activeId ? "nc-srv--active" : ""}`}
      >
        {initials(s.name)}
      </Link>
      {s.unreadCount > 0 && (
        <span aria-hidden className="nc-badge">
          {formatBadge(s.unreadCount)}
        </span>
      )}
    </div>
  );

  return (
    <nav
      aria-label="Серверы"
      className="flex w-[72px] flex-col items-center gap-2 overflow-y-auto bg-nc-rail py-3"
    >
      <div className="relative">
        <Link
          to="/channels/@me"
          title="Личные сообщения"
          aria-label={
            dmUnread ? `Личные сообщения, непрочитанных: ${formatBadge(dmUnread)}` : "Личные сообщения"
          }
          aria-current={homeActive ? "page" : undefined}
          className={`nc-srv ${homeActive ? "nc-srv--active" : ""}`}
        >
          <MessageCircle size={22} />
        </Link>
        {dmUnread > 0 && (
          <span aria-hidden className="nc-badge">
            {formatBadge(dmUnread)}
          </span>
        )}
      </div>
      <div className="w-8 h-[2px] bg-[var(--nc-bg-hover)] rounded" />
      {Object.entries(folders).map(([name, ids]) => (
        <div
          key={name}
          title={name}
          onContextMenu={(e) => {
            e.preventDefault();
            setCtx({ x: e.clientX, y: e.clientY, kind: "folder", name });
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            dropInto(name);
          }}
          className="nc-srv nc-srv--folder"
        >
          <Folder size={22} />
        </div>
      ))}
      <button
        onClick={createFolder}
        title="Создать папку"
        aria-label="Создать папку"
        className={`${pill} rounded-3xl bg-nc-surface text-amber-400`}
      >
        <FolderPlus size={22} />
      </button>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          unassign();
        }}
        title="Перетащите сюда, чтобы убрать из папки"
        className="h-2 w-10 rounded bg-nc-surface/40"
      />
      {servers.filter((s) => !assigned.has(s.id)).map(serverPill)}
      <button
        onClick={onAdd}
        title="Добавить сервер"
        aria-label="Добавить сервер"
        className="nc-srv nc-srv--add"
      >
        +
      </button>
      {ctx && ctx.kind === "server" && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          onClose={() => setCtx(null)}
          items={[
            {
              label: "Прочитать всё",
              onClick: () => {
                void markAllRead().catch((e) => alert(errorMessage(e)));
                setCtx(null);
              },
            },
            {
              label: "Переименовать",
              onClick: () => {
                renameServer(ctx.id!);
                setCtx(null);
              },
            },
          ]}
        />
      )}
      {ctx && ctx.kind === "folder" && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          onClose={() => setCtx(null)}
          items={[
            {
              label: "Переименовать",
              onClick: () => {
                renameFolder();
                setCtx(null);
              },
            },
            {
              label: "Удалить папку",
              danger: true,
              onClick: () => {
                deleteFolder();
                setCtx(null);
              },
            },
          ]}
        />
      )}
    </nav>
  );
}
