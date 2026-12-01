'use client';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
type Confirmation = {
  title: string;
  description: string;
  action?: string;
  destructive?: boolean;
};
type Guard = {
  confirm: (options: Confirmation) => Promise<boolean>;
  updatePending: (value: { dirty: boolean; busy: boolean }) => void;
  getPending: () => { dirty: boolean; busy: boolean };
};
const Context = createContext<Guard | null>(null);
export function AdminInteractions({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<Confirmation | null>(null);
  const resolve = useRef<((result: boolean) => void) | null>(null);
  const pending = useRef({ dirty: false, busy: false });
  const confirm = useCallback(
    (options: Confirmation) =>
      new Promise<boolean>((done) => {
        resolve.current?.(false);
        resolve.current = done;
        setDialog(options);
      }),
    [],
  );
  const finish = (result: boolean) => {
    resolve.current?.(result);
    resolve.current = null;
    setDialog(null);
  };
  const updatePending = useCallback(
    (value: { dirty: boolean; busy: boolean }) => {
      pending.current = value;
    },
    [],
  );
  const getPending = useCallback(() => pending.current, []);
  const value = useMemo(
    () => ({ confirm, updatePending, getPending }),
    [confirm, updatePending, getPending],
  );
  return (
    <Context.Provider value={value}>
      {children}
      <AlertDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open) finish(false);
        }}
      >
        <AlertDialogContent
          className="admin-confirm-dialog"
          overlayClassName="admin-confirm-overlay"
        >
          <div className="admin-confirm-icon">
            <AlertTriangle size={22} aria-hidden="true" />
          </div>
          <AlertDialogTitle>{dialog?.title}</AlertDialogTitle>
          <AlertDialogDescription>{dialog?.description}</AlertDialogDescription>
          <div className="admin-confirm-actions">
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => finish(false)}
            >
              Volver
            </button>
            <button
              type="button"
              className={
                dialog?.destructive
                  ? 'admin-danger-button'
                  : 'admin-primary-button'
              }
              onClick={() => finish(true)}
            >
              {dialog?.action || 'Descartar cambios'}
            </button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </Context.Provider>
  );
}
export function useAdminInteractions() {
  const context = useContext(Context);
  if (!context) throw new Error('Admin interactions required');
  return context;
}
export const discardChanges = {
  title: 'Tienes cambios sin guardar',
  description:
    'Si sales de esta edición, perderás los cambios pendientes. Lo que ya guardaste seguirá igual.',
  action: 'Descartar cambios',
  destructive: true,
};
