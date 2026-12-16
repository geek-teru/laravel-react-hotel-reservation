import type { ReactNode } from "react";

import { Card, CardBody } from "~/components/ui/Card";

/** ログイン・会員登録の画面の枠（見出しとカード） */
export function AuthCard({
  title,
  subtitle,
  formError,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  /** 項目に紐づかないエラー（試行回数の超過など） */
  formError?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="bg-ivory-100/60 px-4 py-16 sm:px-6">
      <div className="mx-auto max-w-md">
        <header className="text-center">
          <h1 className="text-2xl tracking-luxe text-ink-900 sm:text-3xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {subtitle}
            </p>
          )}
        </header>
        <Card className="mt-8">
          <CardBody>
            {formError && (
              <p
                role="alert"
                className="mb-5 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {formError}
              </p>
            )}
            {children}
          </CardBody>
        </Card>
        {footer && (
          <div className="mt-6 text-center text-sm text-muted">{footer}</div>
        )}
      </div>
    </main>
  );
}
