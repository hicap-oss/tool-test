/**
 * Test file for Vertex AI style tool calling
 * Tests with Google's native format instead of OpenAI compatibility layer
 */

import 'dotenv/config';
import fs from 'fs/promises';
import { todo_list, get_folder_tree_structure, get_file_content, create_file_or_folder, edit_file } from './tools.js';

// Execute tool calls with clean UI display
async function executeTool(toolName, args) {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`🔧 Tool: ${toolName.toUpperCase()}`);
  console.log(`${'='.repeat(80)}`);

  let result;
  switch (toolName) {
    case 'todo_list':
      result = await todo_list(args.todos);
      if (result.success) {
        console.log('\n📋 TODO LIST:');
        console.log(`${'─'.repeat(80)}`);
        console.log(result.todoList);
        console.log(`${'─'.repeat(80)}`);
        console.log(`📊 Progress: ${result.progress}`);
      }
      break;

    case 'get_folder_tree_structure':
      result = await get_folder_tree_structure(args.path);
      if (result.success) {
        console.log('\n📁 FOLDER STRUCTURE:');
        console.log(`${'─'.repeat(80)}`);
        console.log(`📂 Path: ${result.path}\n`);
        console.log(result.display);
        console.log(`${'─'.repeat(80)}`);
        console.log(`📊 Total items: ${result.tree.length}`);
      }
      break;

    case 'get_file_content':
      result = await get_file_content(args.filePath);
      if (result.success) {
        console.log('\n📄 FILE CONTENT:');
        console.log(`${'─'.repeat(80)}`);
        console.log(`📂 File: ${result.path}`);
        console.log(`📏 Lines: ${result.lines} | Size: ${result.size} bytes`);
        console.log(`${'─'.repeat(80)}`);
        const preview = result.content.length > 500
          ? result.content.substring(0, 500) + '\n... (truncated)'
          : result.content;
        console.log(preview);
        console.log(`${'─'.repeat(80)}`);
      }
      break;

    case 'create_file_or_folder':
      result = await create_file_or_folder(args.path, args.type, args.content);
      if (result.success) {
        console.log('\n✨ CREATED:');
        console.log(`${'─'.repeat(80)}`);
        console.log(`${result.type === 'file' ? '📄' : '📁'} ${result.type.toUpperCase()}: ${result.path}`);
        if (result.type === 'file' && args.content) {
          console.log(`📏 Size: ${result.size} bytes`);
          const preview = args.content.length > 200
            ? args.content.substring(0, 200) + '\n... (truncated)'
            : args.content;
          console.log(`${'─'.repeat(80)}`);
          console.log('Content:');
          console.log(preview);
        }
        console.log(`${'─'.repeat(80)}`);
      }
      break;

    case 'edit_file':
      result = await edit_file(args.filePath, args.edits);
      if (result.success) {
        console.log('\n✏️  FILE EDITED:');
        console.log(`${'─'.repeat(80)}`);
        console.log(`📄 File: ${result.path}`);
        console.log(`✅ Edits applied: ${result.editsApplied}`);
        console.log(`📏 Size: ${result.originalSize} → ${result.newSize} bytes (${result.newSize - result.originalSize >= 0 ? '+' : ''}${result.newSize - result.originalSize})`);
        console.log(`${'─'.repeat(80)}`);
        console.log('Changes:');
        args.edits.forEach((edit, i) => {
          console.log(`\n  ${i + 1}. Replace:`);
          const oldPreview = edit.old_string.length > 100
            ? edit.old_string.substring(0, 100) + '...'
            : edit.old_string;
          const newPreview = edit.new_string.length > 100
            ? edit.new_string.substring(0, 100) + '...'
            : edit.new_string;
          console.log(`     ❌ "${oldPreview}"`);
          console.log(`     ✅ "${newPreview}"`);
        });
        console.log(`${'─'.repeat(80)}`);
      }
      break;

    default:
      result = { success: false, error: `Unknown tool: ${toolName}` };
  }

  if (!result.success) {
    console.log('\n❌ ERROR:');
    console.log(`${'─'.repeat(80)}`);
    console.log(result.error);
    console.log(`${'─'.repeat(80)}`);
  }

  return result;
}

const API_KEY = process.env.API_KEY;
const MODEL = process.env.MODEL || 'gemini-2.5-pro';
const ENDPOINT = 'https://api.hicap.ai/v1';

// Convert our tools to Vertex AI format
const vertexTools = [
  {
    name: 'todo_list',
    description: 'Create or update a TODO list. Each todo item has a task description and a done status.',
    parameters: {
      type: 'object',
      required: ['todos'],
      properties: {
        todos: {
          type: 'array',
          description: 'Array of todo items',
          items: {
            type: 'object',
            properties: {
              task: { type: 'string', description: 'The task description' },
              done: { type: 'boolean', description: 'Whether the task is completed' }
            },
            required: ['task', 'done']
          }
        }
      }
    }
  },
  {
    name: 'get_folder_tree_structure',
    description: 'Returns the top-level contents of a folder (files and subdirectories at that level only, not recursive).',
    parameters: {
      type: 'object',
      required: ['path'],
      properties: {
        path: { type: 'string', description: 'The path to the folder to list contents for.' }
      }
    }
  },
  {
    name: 'get_file_content',
    description: 'Read and return the contents of a file',
    parameters: {
      type: 'object',
      required: ['filePath'],
      properties: {
        filePath: { type: 'string', description: 'Path to the file to read' }
      }
    }
  },
  {
    name: 'create_file_or_folder',
    description: 'Create a new file or folder',
    parameters: {
      type: 'object',
      required: ['path', 'type'],
      properties: {
        path: { type: 'string', description: 'Path where to create the file or folder' },
        type: { type: 'string', enum: ['file', 'folder'], description: 'Whether to create a file or folder' },
        content: { type: 'string', description: 'Content for the file (only if type is file)' }
      }
    }
  },
  {
    name: 'edit_file',
    description: 'Edit a file by replacing text',
    parameters: {
      type: 'object',
      required: ['filePath', 'edits'],
      properties: {
        filePath: { type: 'string', description: 'Path to the file to edit' },
        edits: {
          type: 'array',
          description: 'Array of edit operations',
          items: {
            type: 'object',
            properties: {
              old_string: { type: 'string', description: 'Text to find and replace' },
              new_string: { type: 'string', description: 'New text to replace with' }
            },
            required: ['old_string', 'new_string']
          }
        }
      }
    }
  }
];

// Load system prompt from file
let systemPrompt;
try {
  systemPrompt = await fs.readFile('./system-prompt.md', 'utf-8');
  console.log('✅ Loaded system prompt from system-prompt.md');
} catch (error) {
  console.error('⚠️  Failed to load system-prompt.md, using default prompt');
  systemPrompt = `You are a helpful AI assistant that can use tools to complete tasks.

Available tools:
- todo_list: Create and manage TODO lists
- get_folder_tree_structure: List folder contents
- get_file_content: Read files
- create_file_or_folder: Create files or folders
- edit_file: Edit existing files by replacing text

Use the tools by calling them as functions, not by describing them in your response.`;
}

async function testVertexAI() {
  console.log('\n' + '═'.repeat(80));
  console.log(`🚀 VERTEX AI TOOL TESTING - ${MODEL}`);
  console.log('═'.repeat(80));
  console.log('📡 Endpoint:', ENDPOINT);
  console.log('🤖 Model:', MODEL);
  console.log('🔑 API Key:', API_KEY ? '✓ Set' : '✗ Not set');
  console.log('═'.repeat(80) + '\n');

  if (!API_KEY) {
    console.error('❌ ERROR: API_KEY not found in .env file');
    process.exit(1);
  }

  const userMessage = "Test all available tools by doing the following tasks in order:\n1. Create a todo list with all the tasks below\n2. Get the folder structure of the current directory\n3. Read the contents of package.json\n4. Create a new folder called 'test-folder'\n5. Create a new file called 'test-folder/hello.txt' with content 'Hello World'\n6. Edit the file 'test-folder/hello.txt' to change 'Hello World' to 'Hello from Gemini!'\n7. Read the updated file to verify the edit\n8. Update the todo list as you complete each task";

  try {
    console.log('┌' + '─'.repeat(78) + '┐');
    console.log('│ 💬 USER MESSAGE' + ' '.repeat(62) + '│');
    console.log('├' + '─'.repeat(78) + '┤');
    const messageLines = userMessage.split('\n');
    messageLines.forEach(line => {
      if (line.length > 76) {
        console.log(`│ ${line.substring(0, 76)}... │`);
      } else {
        console.log(`│ ${line}${' '.repeat(76 - line.length)}│`);
      }
    });
    console.log('└' + '─'.repeat(78) + '┘\n');

    console.log(`📤 Sending request to ${MODEL}...\n`);

    // Build Vertex AI format request
    const contents = [
      {
        role: 'user',
        parts: [{ text: systemPrompt + '\n\n' + userMessage }]
      }
    ];

    let iterationCount = 0;
    const maxIterations = 15;
    let continueLoop = true;

    while (continueLoop && iterationCount < maxIterations) {
      iterationCount++;
      console.log(`\n${'▶'.repeat(40)} ITERATION ${iterationCount} ${'◀'.repeat(40)}\n`);

      // Convert Vertex AI format to messages for the API
      const openaiMessages = [];
      for (const content of contents) {
        if (content.role === 'user') {
          openaiMessages.push({
            role: 'user',
            content: content.parts.map(p => p.text).join('\n')
          });
        } else if (content.role === 'model') {
          // Check if this is a text response or tool calls
          if (content.parts[0].text) {
            // Text response (e.g., plan)
            openaiMessages.push({
              role: 'assistant',
              content: content.parts.map(p => p.text).join('\n')
            });
          } else if (content.parts[0].functionCall) {
            // Model response with tool calls
            openaiMessages.push({
              role: 'assistant',
              content: null,
              tool_calls: content.parts.map((part, idx) => ({
                id: `call_${idx}`,
                type: 'function',
                function: {
                  name: part.functionCall.name,
                  arguments: JSON.stringify(part.functionCall.args)
                }
              }))
            });
          }
        } else if (content.role === 'function') {
          // Tool results - Vertex AI expects role: 'user' with tool results
          const toolResults = content.parts.map((part, i) => ({
            tool_call_id: `call_${i}`,
            role: 'tool',
            name: part.functionResponse.name,
            content: JSON.stringify(part.functionResponse.response)
          }));

          // Send as user message with tool results in content
          openaiMessages.push({
            role: 'user',
            content: toolResults
          });
        }
      }

      const useStreaming = process.env.STREAMING === 'true';
      
      // Make request to Vertex AI
      const response = await fetch(`${ENDPOINT}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': API_KEY
        },
        body: JSON.stringify({
          model: MODEL,
          messages: openaiMessages,
          tools: vertexTools.map(tool => ({
            type: 'function',
            function: {
              name: tool.name,
              description: tool.description,
              parameters: tool.parameters
            }
          })),
          temperature: 0,
          stream: useStreaming
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(`API Error: ${JSON.stringify(data)}`);
      }

      const message = data.choices[0].message;

      // Check for tool calls
      if (message.tool_calls && message.tool_calls.length > 0) {
        console.log(`🛠️  Model requested ${message.tool_calls.length} tool call(s)\n`);

        // Add model's response to conversation
        contents.push({
          role: 'model',
          parts: message.tool_calls.map(tc => ({
            functionCall: {
              name: tc.function.name,
              args: JSON.parse(tc.function.arguments)
            }
          }))
        });

        // Execute tools and add responses
        const functionResponses = [];
        let taskComplete = false;
        
        for (const toolCall of message.tool_calls) {
          const toolName = toolCall.function.name;
          const args = JSON.parse(toolCall.function.arguments);

          const result = await executeTool(toolName, args);

          // Check if this was a todo_list call showing 100% completion
          if (toolName === 'todo_list' && result.success && result.progress) {
            const match = result.progress.match(/(\d+)\/(\d+)/);
            if (match && match[1] === match[2] && parseInt(match[1]) >= 8) {
              taskComplete = true;
            }
          }

          functionResponses.push({
            functionResponse: {
              name: toolName,
              response: result
            }
          });
        }

        contents.push({
          role: 'function',
          parts: functionResponses
        });

        // If task is complete, stop the loop
        if (taskComplete) {
          console.log('\n' + '═'.repeat(80));
          console.log('✅ TASK COMPLETED - All 8/8 tasks finished!');
          console.log('═'.repeat(80));
          continueLoop = false;
        }

      } else {
        // No tool calls, final response
        console.log('\n' + '═'.repeat(80));
        console.log('💭 FINAL RESPONSE');
        console.log('═'.repeat(80));
        console.log(message.content || '(No content)');
        console.log('═'.repeat(80));

        continueLoop = false;
      }
    }

    if (iterationCount >= maxIterations) {
      console.log('\n⚠️  Reached maximum iterations');
    }

    console.log('\n' + '═'.repeat(80));
    console.log('✨ TEST COMPLETED SUCCESSFULLY!');
    console.log('═'.repeat(80) + '\n');

  } catch (error) {
    console.error('\n' + '═'.repeat(80));
    console.error('❌ ERROR OCCURRED');
    console.error('═'.repeat(80));
    console.error('Message:', error.message);
    console.error('\n📋 Full Error Details:');
    console.error(JSON.stringify(error, null, 2));
    console.error('═'.repeat(80) + '\n');
  }
}

testVertexAI();
