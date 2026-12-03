import { ArrowLeftIcon, CircleAlertIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link as RouterLink } from "react-router";
import { CopyButton } from "@/components/app";
import { text } from "../i18n";
import { organization } from "../organization";

/**
 * The API's documentation, for the developer a Unit hands an API Key to - who may have no
 * account, so this page asks for none. Swagger UI is loaded only here: it is larger than the rest
 * of the UI together.
 */
const ApiDocsPage = () => {
  const mount = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const t = text().apiDocs;
  const mcpUrl = `${window.location.origin}/api/mcp`;
  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        linkstead: {
          headers: {
            Authorization: "Bearer <YOUR_API_KEY>"
          },
          type: "http",
          url: mcpUrl
        }
      }
    },
    null,
    2
  );

  useEffect(() => {
    let current = true;
    Promise.all([import("swagger-ui-dist/swagger-ui-es-bundle.js"), import("swagger-ui-dist/swagger-ui.css")])
      .then(([{ default: SwaggerUI }]) => {
        if (current && mount.current) {
          SwaggerUI({
            deepLinking: false,
            defaultModelsExpandDepth: 0,
            docExpansion: "list",
            domNode: mount.current,
            // A pasted key stays for this visit only, not in the browser's storage.
            persistAuthorization: false,
            url: "/api/openapi.json"
          });
        }
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, []);

  return (
    <div className='min-h-dvh bg-white'>
      <header className='border-b'>
        <div className='mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3'>
          <RouterLink
            className='inline-flex items-center gap-1 text-muted-foreground text-sm hover:text-foreground'
            to='/'
          >
            <ArrowLeftIcon className='size-4' />
            {organization().name}
          </RouterLink>
          <h1 className='font-semibold'>{t.title}</h1>
        </div>
      </header>
      <div className='mx-auto max-w-5xl space-y-4 px-4 pt-4 text-sm'>
        <p>{t.intro}</p>
        <section className='space-y-3 rounded-lg border bg-muted/20 p-4'>
          <div className='flex flex-wrap items-start justify-between gap-2'>
            <div className='space-y-1'>
              <h2 className='font-semibold text-base'>{t.mcpTitle}</h2>
              <p className='text-muted-foreground'>{t.mcpIntro}</p>
            </div>
            <CopyButton value={mcpSnippet} />
          </div>
          <p>
            <span className='font-medium'>{t.mcpEndpoint}:</span>{" "}
            <code className='break-all rounded bg-muted px-1.5 py-0.5 font-mono text-xs'>{mcpUrl}</code>
          </p>
          <div className='space-y-1'>
            <p className='font-medium text-muted-foreground text-xs'>{t.mcpConfig}</p>
            <pre className='overflow-x-auto rounded-md border bg-background p-3 font-mono text-xs'>{mcpSnippet}</pre>
          </div>
        </section>
        {failed && (
          <p className='flex items-center gap-2 text-destructive'>
            <CircleAlertIcon className='size-4' />
            {t.failed}{" "}
            <a className='underline' href='/api/openapi.json'>
              /api/openapi.json
            </a>
            .
          </p>
        )}
      </div>
      {/* Swagger UI's own tables are wider than a phone: they scroll inside, not the page. */}
      <div className='mx-auto max-w-5xl overflow-x-auto pb-10' ref={mount} />
    </div>
  );
};

export { ApiDocsPage };
