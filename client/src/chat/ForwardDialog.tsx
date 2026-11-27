import { useState } from "react";
import type { Message } from "../generated/Message";
import { forwardMessage } from "../messages";
import { Modal, errorMessage, ghostButton, inputClass } from "../Modal";
import { useGuilds } from "../guilds";
import { dmTitle, useDms } from "../dms";

/** Выбор канала для пересылки: серверные текст-каналы без текущего, затем ЛС и группы. */
export function ForwardDialog({
  message,
  onClose,
  onError,
}: {
  message: Message;
  onClose: () => void;
  onError: (e: string) => void;
}) {
  const servers = useGuilds((s) => s.servers);
  const allChannels = useGuilds((s) => s.channels);
  const dms = useDms((s) => s.dms);
  const [pending, setPending] = useState<number | null>(null);

  const groups: { serverId: number; title: string; channels: { id: number; name: string }[] }[] = (
    servers ?? []
  )
    .map((srv) => ({
      serverId: srv.id,
      title: srv.name,
      channels: (allChannels[srv.id] ?? [])
        .filter((c) => c.kind === 'text' && c.id !== message.channelId)
        .map((c) => ({ id: c.id, name: c.name })),
    }))
    .filter((g) => g.channels.length > 0);

  const onPick = async (channelId: number) => {
    setPending(channelId);
    try {
      await forwardMessage(message.id, channelId);
      onClose();
    } catch (e) {
      onError(errorMessage(e));
      setPending(null);
    }
  };

  return (
    <Modal title="Переслать сообщение" onClose={onClose}>
      <div className="max-h-[60vh] space-y-3 overflow-y-auto">
        {groups.length === 0 && (!dms || dms.length === 0) && (
          <p className="text-nc-muted">Нет других каналов для пересылки.</p>
        )}
        {groups.map((g) => (
          <section key={g.serverId}>
            <h3 className="mb-1 text-xs font-semibold uppercase text-nc-muted">{g.title}</h3>
            <ul className="space-y-1">
              {g.channels.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    disabled={pending !== null}
                    onClick={() => void onPick(c.id)}
                    className={`w-full rounded px-2 py-1 text-left hover:bg-nc-hover disabled:opacity-60 ${
                      pending === c.id ? ghostButton : ''
                    }`}
                  >
                    #{c.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {dms && dms.length > 0 && (
          <section>
            <h3 className="mb-1 text-xs font-semibold uppercase text-nc-muted">Личные сообщения</h3>
            <ul className="space-y-1">
              {dms
                .filter((d) => d.id !== message.channelId)
                .map((d) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      disabled={pending !== null}
                      onClick={() => void onPick(d.id)}
                      className={`w-full rounded px-2 py-1 text-left hover:bg-nc-hover disabled:opacity-60 ${
                        pending === d.id ? inputClass : ''
                      }`}
                    >
                      @{dmTitle(d)}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        )}
      </div>
    </Modal>
  );
}
