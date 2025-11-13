# AI Tool Testing

Test tool calling with OpenAI-compatible APIs using Claude models.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure your API key in `.env`:
```bash
API_KEY=your-api-key-here
MODEL=claude-sonnet-4.5
```

## Usage

### Basic Tool Test
Tests 5 basic tools (todo_list, folder structure, file read/write/edit):
```bash
npm test
```

### Code Agent Test
Tests 7 code analysis tools (semantic search, graph navigation, etc.):
```bash
npm run code-test
```

### Vertex AI Format Test
Tests basic tools using Vertex AI's native format (uses same tools as basic test):
```bash
npm run vertex-test
```

### Flash Model Test
Tests basic tools optimized for Gemini Flash models (sequential task processing):
```bash
npm run flash-test
```

## What It Tests

**Basic Test (`npm test`):**
- ✅ Todo list management
- ✅ Folder structure listing (non-recursive)
- ✅ File reading
- ✅ File/folder creation
- ✅ File editing

**Code Agent Test (`npm run code-test`):**
- ✅ Documentation semantic search
- ✅ Node connection finding
- ✅ Code retrieval
- ✅ Dependency analysis
- ✅ Folder tree structure
- ✅ Node semantic search
- ✅ Similar node finding

**Flash Model Test (`npm run flash-test`):**
- ✅ Sequential task processing (one task at a time)
- ✅ Folder structure listing
- ✅ File reading
- ✅ File/folder creation
- ✅ File editing
- ✅ Optimized for Gemini Flash models

## Requirements

- OpenAI-compatible API endpoint at `https://api.hicap.ai/v1`
- API must support:
  - Tool calling in OpenAI format
  - Anthropic's native `tool_result` format for responses
  - System prompts via `system` parameter
  - Models: `claude-sonnet-4.5`, `claude-haiku-4.5`, etc.

## Notes

- Tool results use Anthropic's native format (`type: 'tool_result'`, `tool_use_id`)
- Maximum 15 iterations to prevent infinite loops
- All tool calls are logged with detailed output
