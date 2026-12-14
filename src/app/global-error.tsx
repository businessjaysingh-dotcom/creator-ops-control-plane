"use client";

import ErrorPage from "./error";

export default function GlobalError(props: Parameters<typeof ErrorPage>[0]) {
  return (
    <html lang="en">
      <body>
        <style>{`
          :root {
            --bg: #0B0D10;
            --text: #EDEFF2;
            --btn-bg: #F2F4F7;
            --border-control: #5E6875;
            --focus: #9CC2FF;
          }
          body { margin: 0; font: 16px/1.5 system-ui, sans-serif; color: var(--text); background: var(--bg); }
          main { display: grid; min-height: 100dvh; place-items: center; padding-inline: 16px; text-align: center; }
          main > div { max-width: 480px; }
          a, button { display: inline-flex; align-items: center; margin: 6px; padding: 0 16px; min-height: 44px;
            font: inherit; border: 1px solid var(--border-control); border-radius: 10px; color: inherit; cursor: pointer; }
          button { color: var(--bg); background: var(--btn-bg); }
          .font-mono { font: 13px monospace; overflow-wrap: anywhere; }
          :focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
        `}</style>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}
