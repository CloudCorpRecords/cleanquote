# cleanquote

Free service-business tools: cleaning price estimates, quote and invoice PDFs, tax and blower rules. cleanquote is a local forwarding client for the hosted MCP service at eoslog.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`estimate_house_cleaning_price`** — Prices one residential house cleaning visit with the math behind EosLog's free cleaning price calculator: time on site from the home's size and square footage, times a frequency factor and the cleaner's hourly rate, plus supplies, drive and add-ons, adjusted for the local market and rounded to $5.
- **`create_quote_pdf`** — Makes a professional quote (estimate) PDF for a small service business from the details the user gives: the business name, the customer, and each line item's name, quantity and price, plus an optional tax rate, discount, deposit, note and how many days the quote stays valid. Required: `business_name`, `line_items`.
- **`create_invoice_pdf`** — Makes a professional invoice PDF for a small service business from the details the user gives: the business name, the customer, and each line item's name, quantity and price, plus an optional tax rate, discount, payment terms, service date, invoice number and note. Required: `business_name`, `line_items`.
- **`cleaning_sales_tax_by_state`** — Says whether state sales tax (or the state's equivalent) applies to home (residential) and commercial cleaning services in one US state or DC, from EosLog's state by state reference. Required: `state`.
- **`gas_leaf_blower_rules`** — Lists adopted local laws that ban or restrict gas leaf blowers in one US state, or one city or town in it, from EosLog's sourced table: the rule, when it took or takes effect and any later phases, who is cited, the penalty, and the official sources with the date each row was checked. Required: `state`.
- **`find_free_tool`** — Finds the free EosLog tool for a service business task: a quote or invoice generator (with a page for the trade where one exists), a price calculator for house, move-out, deep, commercial or Airbnb cleaning, pressure washing or landscaping (with the URL params that prefill it), or contract and fo... Required: `need`.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/cleanquote mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "cleanquote": {
      "command": "npx",
      "args": ["-y", "@reneturcios/cleanquote", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/cleanquote
docker run --rm ghcr.io/cloudcorprecords/cleanquote estimate_house_cleaning_price '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
cleanquote estimate_house_cleaning_price '{}'
cleanquote create_quote_pdf '{"business_name":"test business name","line_items":["a","b"]}'
cleanquote --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `CLEANQUOTE_MCP_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://eoslog.com/mcp/free`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so cleanquote sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `cleanquote error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The full captured surface is 6 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
