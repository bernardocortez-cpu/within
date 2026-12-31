import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { useAuth } from "../auth/provider";
import { subscribe } from "../activity/store";
import { listDocuments } from "./store";
import { syncWellness } from "./sync";
import { syncIsDue } from "../sync/pull";
import { type WellnessDocument } from "./model";
import { appMessage } from "@/lib/app-error";
import { strings } from '@/i18n';
const s = strings({
  pt: {
    readFailed: "Não foi possível ler os registos.",
  },
  en: {
    readFailed: "Couldn't read your records.",
  },
  es: {
    readFailed: "No se han podido leer los registros.",
  },
  fr: {
    readFailed: "Impossible de lire les données.",
  },
  de: {
    readFailed: "Die Einträge konnten nicht gelesen werden.",
  },
  it: {
    readFailed: "Impossibile leggere le voci.",
  },
});

type State = {
  documents: WellnessDocument[];
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  sync: () => Promise<void>;
};
const Context = createContext<State | null>(null);
export function WellnessProvider({ children }: { children: ReactNode }) {
  const owner = useAuth().session?.user.id ?? null,
    current = useRef(owner);
  const [snapshot, setSnapshot] = useState<{
    owner: string | null;
    documents: WellnessDocument[];
  }>({ owner: null, documents: [] });
  const [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    current.current = owner;
  }, [owner]);
  const refresh = useCallback(async () => {
    if (!owner) {
      setLoading(false);
      return;
    }
    try {
      const documents = await listDocuments(owner);
      if (current.current === owner) {
        setSnapshot({ owner, documents });
      }
    } catch {
      if (current.current === owner)
        setError(s.readFailed);
    } finally {
      if (current.current === owner) setLoading(false);
    }
  }, [owner]);
  const lastSync = useRef(0);
  const sync = useCallback(async () => {
    if (!owner) return;
    lastSync.current = Date.now();
    let changed = true;
    try {
      changed = await syncWellness(owner);
      if (current.current === owner) setError("");
    } catch (e) {
      if (current.current === owner) setError(appMessage(e, s.readFailed));
    }
    if (changed) await refresh();
  }, [owner, refresh]);
  useEffect(() => {
    let alive = true,
      timer: ReturnType<typeof setTimeout> | undefined;
    const remove = subscribe("wellness", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (alive) void refresh();
      }, 100);
    });
    void (async () => {
      setLoading(true); setError('');
      await refresh();
      void sync();
    })();
    const app = AppState.addEventListener("change", (state) => {
        if (state === "active") {
          void refresh();
          void sync();
        }
      }),
      interval = setInterval(() => {
        if (!owner || AppState.currentState !== "active") return;
        void syncIsDue(owner, "wellness", lastSync.current)
          .then((due) => {
            if (alive && due) void sync();
          })
          .catch(() => undefined);
      }, 60000);
    return () => {
      alive = false;
      remove();
      app.remove();
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [owner, refresh, sync]);
  return (
    <Context.Provider
      value={{
        documents: snapshot.owner === owner ? snapshot.documents : [],
        loading: Boolean(owner)&&(snapshot.owner!==owner||loading),
        error,
        refresh,
        sync,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWellness() {
  const state = useContext(Context);
  if (!state) throw new Error("WellnessProvider missing");
  return state;
}
