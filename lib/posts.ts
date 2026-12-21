export const posts = [
  {
    "slug": "react-search-stale-responses",
    "title": "Stop stale search results from overwriting newer ones in React",
    "description": "Use React effect cleanup to keep an older network response from replacing current search results.",
    "topic": "React",
    "intro": "A search box has two clocks: the user’s typing and the network. If a request for “re” finishes after a request for “react”, applying both responses in arrival order shows the wrong results. Debouncing reduces request volume, but doesn’t order requests that are already in flight.",
    "sections": [
      [
        "Tie each request to one query",
        "When the query changes, mark the previous request obsolete in the effect cleanup and cancel it with AbortController if the client supports it. Only update results, loading state, and errors if the request still belongs to the current effect. Don’t display cancellation as an error. If the query becomes empty, clear the previous results."
      ],
      [
        "Test the race directly",
        "Hold both mocked responses. Search for “re”, then “react”, and resolve “react” first. Release “re” afterward and assert that the visible list still contains the results for “react”. Repeat with a late error from the older request so it can’t replace current results with an error message."
      ]
    ],
    "source": [
      "React: fetching data with Effects",
      "https://react.dev/reference/react/useEffect#fetching-data-with-effects"
    ],
    "published": "2026-12-21",
    "snippet": "useEffect(() => {\n  const controller = new AbortController();\n  let current = true;\n\n  if (!query.trim()) {\n    setResults([]);\n    setError(null);\n    setLoading(false);\n  } else {\n    setError(null);\n    setLoading(true);\n    search(query, { signal: controller.signal })\n      .then(results => { if (current) setResults(results); })\n      .catch(() => { if (current) setError(\"Search failed. Try again.\"); })\n      .finally(() => { if (current) setLoading(false); });\n  }\n\n  return () => {\n    current = false;\n    controller.abort();\n  };\n}, [query]);",
    "exampleNote": "This example assumes search is a stable function that returns a promise and accepts an AbortSignal."
  },
  {
    "slug": "typescript-runtime-api-boundary",
    "title": "Validate API responses at the TypeScript boundary",
    "description": "Treat parsed JSON as unknown, check its shape, and keep failure separate from an empty result.",
    "topic": "TypeScript",
    "intro": "A TypeScript annotation describes what your code expects. It does not check what a server actually sends. Writing “as User[]” after parsing JSON can hide a mismatch until a component tries to render it.",
    "sections": [
      [
        "Validate once, where data enters",
        "Treat parsed JSON as unknown. Check that items is an array and that each item has the fields your code uses, such as a string id and name. Then map the checked result into your own application type. Keep the UI independent of how another service names or nests its fields."
      ],
      [
        "Keep empty and invalid separate",
        "A valid empty list means no records match. An invalid response means the app can’t tell. Show different states so users know whether to change a filter or try again. In tests, cover a valid list, an empty list, and a list with one malformed item. Decide explicitly whether to reject or skip malformed entries instead of silently turning all failures into zero results."
      ]
    ],
    "source": [
      "TypeScript Handbook: narrowing",
      "https://www.typescriptlang.org/docs/handbook/2/narrowing.html"
    ],
    "published": "2026-12-21",
    "snippet": "type User = { id: string; name: string };\n\nfunction isUser(value: unknown): value is User {\n  if (typeof value !== \"object\" || value === null) return false;\n  const record = value as Record<string, unknown>;\n  return typeof record.id === \"string\" &&\n    typeof record.name === \"string\";\n}\n\nfunction parseUsers(payload: unknown): User[] {\n  if (typeof payload !== \"object\" || payload === null ||\n      !(\"items\" in payload) || !Array.isArray(payload.items) ||\n      !payload.items.every(isUser)) {\n    throw new Error(\"Invalid user list\");\n  }\n  return payload.items.map(({ id, name }) => ({ id, name }));\n}",
    "exampleNote": "Check the HTTP status before handing the parsed body to this guard."
  },
  {
    "slug": "node-retry-ambiguous-write",
    "title": "Test retries when a Node.js API write succeeds but the response is lost",
    "description": "Simulate a lost response after a write and verify that retrying does not create a duplicate job.",
    "topic": "Node.js",
    "intro": "A timeout doesn’t tell the caller whether the server finished the work. A report-export endpoint might save a job and then lose the connection before returning its ID. Retrying with a fresh request can create a second export.",
    "sections": [
      [
        "Give the operation a stable key",
        "Generate one key per intended export and reuse it on retries. Scope the key to the caller and the operation. Save the key and its result with the write and enforce uniqueness in the database. An in-memory check won’t protect two server instances. If the same key arrives with different input, reject the mismatch."
      ],
      [
        "Test the uncertain outcome",
        "Commit the first job, then simulate losing the response. Retry with the same key and assert that the existing job ID comes back and only one job exists. Also test two concurrent requests with that key. If a worker dispatches an external job after the database transaction, make that dispatch retry-safe as well."
      ]
    ],
    "source": [
      "AWS Builders’ Library: Making retries safe with idempotent APIs",
      "https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/"
    ],
    "published": "2026-12-21",
    "snippet": "Test scenario: a lost response after commit\n\n1. POST /exports with a new idempotency key.\n2. Commit the queued export, then drop the test connection.\n3. Repeat the POST with the same key and identical input.\n4. Assert that the returned ID matches the committed job.\n5. Query the database: exactly one job exists for that key.\n6. Retry the same key with changed input: expect a conflict.",
    "exampleNote": "Use a disposable database and inject the failure after commit, rather than racing a real timeout."
  }
];
export const findPost = (slug: string) => posts.find((post) => post.slug === slug);
