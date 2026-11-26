'use client';

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/ui/Icon';
import { useMessages } from '@/i18n/MessagesProvider';

const OLD_HOSTNAME = 'https://helper.teachers-assist.com';
const NEW_ORIGIN = 'https://little-teacher-helper.tim80411.workers.dev';
const DISMISSED_KEY = 'domain-migration-notice-dismissed-v1';
const NOTICE_CHANGE_EVENT = 'domain-migration-notice-change';
const STUDENT_ROUTE_PREFIXES = ['/join', '/helper', '/demo/helper'];
let dismissedInMemory = false;

function subscribeToNotice(listener: () => void): () => void {
  window.addEventListener(NOTICE_CHANGE_EVENT, listener);
  return () => window.removeEventListener(NOTICE_CHANGE_EVENT, listener);
}

function getNoticeSnapshot(): boolean {
  if (typeof window === 'undefined' || window.location.hostname !== OLD_HOSTNAME) return false;
  if (dismissedInMemory) return false;
  try {
    return sessionStorage.getItem(DISMISSED_KEY) !== '1';
  } catch {
    return true;
  }
}

function getNoticeServerSnapshot(): boolean {
  return false;
}

function getTeacherIdSnapshot(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('teacherId');
  } catch {
    return null;
  }
}

function getTeacherIdServerSnapshot(): string | null {
  return null;
}

const emptySubscribe = (): (() => void) => () => {};

function isStudentRoute(pathname: string): boolean {
  return STUDENT_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function DomainMigrationNotice() {
  const messages = useMessages();
  const pathname = usePathname();
  const visible = useSyncExternalStore(
    subscribeToNotice,
    getNoticeSnapshot,
    getNoticeServerSnapshot
  );
  const teacherId = useSyncExternalStore(
    emptySubscribe,
    getTeacherIdSnapshot,
    getTeacherIdServerSnapshot
  );
  const studentRoute = isStudentRoute(pathname);

  const dismiss = useCallback(() => {
    dismissedInMemory = true;
    try {
      sessionStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // Dismissing still works if session storage is unavailable.
    }
    window.dispatchEvent(new Event(NOTICE_CHANGE_EVENT));
  }, []);

  useEffect(() => {
    if (!visible || studentRoute) return;

    const previousOverflow = document.body.style.overflow;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') dismiss();
    }
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [dismiss, studentRoute, visible]);

  const transferUrl = useMemo(() => {
    const url = new URL('/teacher', NEW_ORIGIN);
    if (teacherId) url.searchParams.set('tid', teacherId);
    return url.toString();
  }, [teacherId]);

  if (!visible || studentRoute) return null;

  return (
    <div className="domain-migration-backdrop" onClick={dismiss}>
      <section
        aria-labelledby="domain-migration-title"
        aria-describedby="domain-migration-description"
        aria-modal="true"
        className="domain-migration-dialog"
        onClick={(event) => event.stopPropagation()}
        role="alertdialog"
      >
        <button
          aria-label={messages.domainMigration.close}
          className="domain-migration-close"
          onClick={dismiss}
          type="button"
        >
          <Icon name="lucide:x" size={22} />
        </button>

        <div className="domain-migration-heading">
          <Icon name="lucide:alert-triangle" size={28} />
          <h2 id="domain-migration-title">{messages.domainMigration.title}</h2>
        </div>

        <div className="domain-migration-content" id="domain-migration-description">
          <p className="domain-migration-date">{messages.domainMigration.date}</p>

          <div className="domain-migration-addresses">
            <div>
              <span className="domain-migration-label">{messages.domainMigration.oldUrlLabel}</span>
              <code className="domain-migration-url">https://helper.teachers-assist.com</code>
            </div>
            <div>
              <span className="domain-migration-label">{messages.domainMigration.newUrlLabel}</span>
              <code className="domain-migration-url">{NEW_ORIGIN}</code>
            </div>
          </div>

          <section className="domain-migration-section">
            <h3>{messages.domainMigration.cloudDataTitle}</h3>
            <p>{messages.domainMigration.cloudData}</p>
          </section>

          <section className="domain-migration-pending">
            <h3>
              <Icon name="lucide:alert-triangle" size={19} />
              {messages.domainMigration.pendingTitle}
            </h3>
            <p>{messages.domainMigration.pendingData}</p>
          </section>

          <p className="domain-migration-keep-link">{messages.domainMigration.keepLink}</p>
          {!teacherId && (
            <p className="domain-migration-missing-id">{messages.domainMigration.missingTeacherId}</p>
          )}

          <a className="btn btn-lg btn-danger domain-migration-transfer" href={transferUrl}>
            <Icon name="lucide:external-link" size={19} />
            {messages.domainMigration.transfer}
          </a>
        </div>
      </section>
    </div>
  );
}
