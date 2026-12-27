export function GET() {
  return new Response(
    `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ReleaseForge API</title>
<link rel="stylesheet" href="/reference/swagger-ui.css"></head>
<body><main id="swagger-ui"></main>
<script src="/reference/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({url:'/openapi.json',dom_id:'#swagger-ui',validatorUrl:null,docExpansion:'none',persistAuthorization:false,supportedSubmitMethods:[],deepLinking:true})</script></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
