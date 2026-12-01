import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getDb } from '../../data/db/client';
import { friendlyDbError } from '../../utils/dbErrors';
import { getKingdomView } from '../../domain/services/kingdomService';
import { useAppStore } from '../../state/appStore';
import { kingdomUiLock } from '../../state/kingdomUiLock';

export function useKingdomScreen() {
  const refresh = useAppStore((s) => s.refresh);
  const [kingdom, setKingdom] = useState<Awaited<ReturnType<typeof getKingdomView>> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const load = useCallback(async () => {
    const db = await getDb();
    setKingdom(await getKingdomView(db));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const runKingdom = async (fn: (db: Awaited<ReturnType<typeof getDb>>) => Promise<{ message: string }>) => {
    if (lock.current || !kingdomUiLock.tryAcquire()) return;
    lock.current = true;
    setBusy(true);
    let actionMessage = '';
    try {
      const db = await getDb();
      const r = await fn(db);
      actionMessage = r.message;
      setMsg(r.message);
    } catch (err) {
      setMsg(friendlyDbError(err));
      lock.current = false;
      kingdomUiLock.release();
      setBusy(false);
      return;
    }
    try {
      await refresh();
      await load();
    } catch (err) {
      setMsg(`${actionMessage} · ${friendlyDbError(err)}`);
      try {
        await load();
      } catch {
        /* keep kingdom snapshot */
      }
    } finally {
      lock.current = false;
      kingdomUiLock.release();
      setBusy(false);
    }
  };

  return { kingdom, msg, setMsg, busy, runKingdom, load };
}