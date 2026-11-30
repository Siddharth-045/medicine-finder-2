export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Medicine Finder REST API',
    version: '1.0.0',
    description:
      'Centralized healthcare medicine discovery, price comparison, pharmacy inventory management, and OpenStreetMap pharmacy locator API.',
  },
  servers: [{ url: '/api', description: 'Primary API Gateway' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new customer or pharmacy owner account',
        responses: { '201': { description: 'Account registered and JWT issued' }, '400': { description: 'Validation error' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Authenticate user and issue JWT access token',
        responses: { '200': { description: 'Authenticated successfully' }, '401': { description: 'Invalid credentials' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Retrieve current authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Current user object' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/medicines': {
      get: {
        tags: ['Medicines'],
        summary: 'List medicines with pagination and category/dosage filters',
        responses: { '200': { description: 'Paginated medicine catalog' } },
      },
    },
    '/medicines/search': {
      get: {
        tags: ['Medicines'],
        summary: 'Search medicines by name, brand, generic salt, or manufacturer',
        parameters: [{ name: 'q', in: 'query', schema: { type: 'string' }, description: 'Search query' }],
        responses: { '200': { description: 'Matching medicine records' } },
      },
    },
    '/medicines/{id}': {
      get: {
        tags: ['Medicines'],
        summary: 'Get detailed medicine monograph and reference information',
        responses: { '200': { description: 'Medicine details' }, '404': { description: 'Not found' } },
      },
    },
    '/medicines/{id}/availability': {
      get: {
        tags: ['Price Comparison'],
        summary: 'Compare medicine prices and stock availability across approved pharmacies',
        responses: { '200': { description: 'Sorted pharmacy availability listings with lowest price indicator' } },
      },
    },
    '/pharmacies': {
      get: {
        tags: ['Pharmacies'],
        summary: 'List approved pharmacies filtered by city, PIN code, or search term',
        responses: { '200': { description: 'Approved pharmacy list' } },
      },
    },
    '/pharmacies/nearby': {
      get: {
        tags: ['Pharmacies'],
        summary: 'Find nearby approved pharmacies sorted by Haversine distance',
        responses: { '200': { description: 'Nearby pharmacies with distance in km' } },
      },
    },
    '/pharmacies/register': {
      post: {
        tags: ['Pharmacies'],
        summary: 'Submit pharmacy registration with coordinates for admin approval',
        responses: { '201': { description: 'Pharmacy registration submitted for review' } },
      },
    },
    '/inventory': {
      get: {
        tags: ['Pharmacy Inventory'],
        summary: 'Fetch inventory records for the authenticated pharmacy owner',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Owner inventory items and statistics' } },
      },
      post: {
        tags: ['Pharmacy Inventory'],
        summary: 'Add a medicine listing to the owner pharmacy inventory',
        security: [{ bearerAuth: [] }],
        responses: { '201': { description: 'Inventory item created' } },
      },
    },
    '/inventory/{id}': {
      put: {
        tags: ['Pharmacy Inventory'],
        summary: 'Update price, stock quantity, or status of an owned inventory listing',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Inventory item updated' } },
      },
      delete: {
        tags: ['Pharmacy Inventory'],
        summary: 'Remove a medicine listing from owned inventory',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Inventory item deleted' } },
      },
    },
    '/admin/dashboard': {
      get: {
        tags: ['Admin'],
        summary: 'Retrieve platform-wide counts and health metrics',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Admin dashboard statistics' } },
      },
    },
    '/admin/pharmacies/{id}/approve': {
      put: {
        tags: ['Admin'],
        summary: 'Approve a pending pharmacy registration',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Pharmacy approved' } },
      },
    },
    '/admin/pharmacies/{id}/reject': {
      put: {
        tags: ['Admin'],
        summary: 'Reject a pending pharmacy registration',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Pharmacy rejected' } },
      },
    },
  },
};

export function renderSwaggerHtml(): string {
  const endpoints = Object.entries(openApiSpec.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, meta]) => ({
      method: method.toUpperCase(),
      path: `/api${path}`,
      tag: meta.tags?.[0] || 'General',
      summary: meta.summary,
      secured: Boolean((meta as { security?: unknown }).security),
    }))
  );

  const rows = endpoints
    .map(
      (ep) => `
      <tr>
        <td><span class="method m-${ep.method.toLowerCase()}">${ep.method}</span></td>
        <td class="mono">${ep.path}</td>
        <td>${ep.tag}</td>
        <td>${ep.summary}</td>
        <td>${ep.secured ? 'Bearer JWT' : 'Public'}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Medicine Finder — OpenAPI / Swagger Reference</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 32px; }
    .wrap { max-width: 1100px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px; }
    h1 { margin: 0 0 8px; font-size: 24px; }
    p { color: #475569; margin: 0 0 24px; }
    .links { margin-bottom: 20px; display: flex; gap: 12px; }
    a { color: #0284c7; text-decoration: none; font-weight: 600; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f1f5f9; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; }
    .mono { font-family: ui-monospace, monospace; font-size: 13px; }
    .method { display: inline-block; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-size: 11px; font-family: ui-monospace, monospace; }
    .m-get { background: #e0f2fe; color: #0369a1; }
    .m-post { background: #dcfce7; color: #15803d; }
    .m-put { background: #fef3c7; color: #b45309; }
    .m-delete { background: #fee2e2; color: #b91c1c; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Medicine Finder REST API (OpenAPI 3.0.3)</h1>
    <p>${openApiSpec.info.description}</p>
    <div class="links">
      <a href="/api/openapi.json" target="_blank">Download OpenAPI JSON Schema</a>
      <a href="/">← Back to Medicine Finder App</a>
    </div>
    <table>
      <thead>
        <tr>
          <th>Method</th>
          <th>Endpoint</th>
          <th>Module</th>
          <th>Description</th>
          <th>Auth</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
</body>
</html>`;
}
