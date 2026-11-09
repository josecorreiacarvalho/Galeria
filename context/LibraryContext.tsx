import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AppState, Linking, Platform } from "react-native";
import {
  mediaLibrary,
  messageFor,
  permission,
  type PermissionResponse,
} from "../lib/media";

type LibraryState = {
  access: PermissionResponse | null;
  checking: boolean;
  error: string | null;
  authorize: () => Promise<void>;
  check: () => Promise<void>;
  chooseMore: () => Promise<void>;
  revision: number;
  changed: () => void;
};
const Context = createContext<LibraryState | null>(null);
export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [access, setAccess] = useState<PermissionResponse | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const changed = useCallback(() => setRevision((value) => value + 1), []);
  const check = useCallback(async () => {
    if (Platform.OS === "web") {
      setChecking(false);
      return;
    }
    try {
      setAccess(await permission());
      setError(null);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setChecking(false);
    }
  }, []);
  const authorize = useCallback(async () => {
    setChecking(true);
    try {
      if (access && !access.canAskAgain && !access.granted) {
        await Linking.openSettings();
        return;
      }
      setAccess(await permission(true));
      setError(null);
      changed();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setChecking(false);
    }
  }, [access, changed]);
  const chooseMore = useCallback(async () => {
    try {
      const lib = await mediaLibrary();
      await lib.presentPermissionsPickerAsync(["photo", "video"]);
      await check();
      changed();
    } catch (e) {
      setError(messageFor(e));
    }
  }, [check, changed]);
  useEffect(() => {
    let active = true;

    void Promise.resolve().then(() => {
      if (active) return check();
    });

    return () => {
      active = false;
    };
  }, [check]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void check();
        changed();
      }
    });
    return () => sub.remove();
  }, [check, changed]);
  useEffect(() => {
    if (!access?.granted) return;
    let stopped = false;
    let subscription: { remove: () => void } | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void mediaLibrary()
      .then((lib) => {
        if (stopped) return;
        subscription = lib.addListener(() => {
          if (timer) clearTimeout(timer);
          timer = setTimeout(changed, 350);
        });
      })
      .catch(() => {});
    return () => {
      stopped = true;
      subscription?.remove();
      if (timer) clearTimeout(timer);
    };
  }, [access?.granted, changed]);
  const value = useMemo(
    () => ({
      access,
      checking,
      error,
      authorize,
      check,
      chooseMore,
      revision,
      changed,
    }),
    [access, checking, error, authorize, check, chooseMore, revision, changed],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useLibrary() {
  const context = useContext(Context);
  if (!context) throw new Error("LibraryProvider ausente.");
  return context;
}
