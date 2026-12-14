"use client";

import ErrorPage from "./error";

export default function GlobalError(props: Parameters<typeof ErrorPage>[0]) {
  return (
    <html lang="en">
      <body>
        <style>{`
          body { margin: 0; font: 16px/1.5 system-ui, sans-serif; color: #EDEFF2; background: #0B0D10; }
          main { display: grid; min-height: 100dvh; place-items: center; padding-inline: 16px; text-align: center; }
          main > div { max-width: 480px; }
          a, button { display: inline-flex; align-items: center; margin: 6px; padding: 0 16px; min-height: 44px;
            font: inherit; border: 1px solid #5E6875; border-radius: 10px; color: inherit; cursor: pointer; }
          button { color: #0B0D10; background: #F2F4F7; }
          .font-mono { font: 13px monospace; overflow-wrap: anywhere; }
          :focus-visible { outline: 2px solid #9CC2FF; outline-offset: 2px; }
        `}</style>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}
