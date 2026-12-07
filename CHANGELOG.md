# Changelog

## 0.1.0 (2026-12-06)

- First release: a forwarding client for the hosted com.eoslog/free-tools MCP server (v1.1.0). All captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `estimate_house_cleaning_price`, `create_quote_pdf`, `create_invoice_pdf`, `cleaning_sales_tax_by_state`, `gas_leaf_blower_rules`, `find_free_tool` — the full captured surface, 6 of 6 tools.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `cleanquote error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The registry record declares no headers on the remote, so no auth header is ever sent.
