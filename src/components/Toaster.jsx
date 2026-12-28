import { hideToast, toastStore } from '../lib/toast.js';
import { useStore } from '../lib/store.js';

export function Toaster() {
  const toast = useStore(toastStore, null);
  return (
    <div className="toaster" role="status">
      {toast && (
        <div className="toast" key={toast.id}>
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                hideToast();
                toast.action.run();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
