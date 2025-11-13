/**
 * Test file optimized for Gemini Flash models
 * Flash models prefer simpler prompts and stop after each tool call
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
const MODEL = process.env.MODEL || 'gemini-2.5-flash';
const ENDPOINT = 'https://api.hicap.ai/v1';

// Tool definitions
const flashTools = [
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
    description: 'Returns the top-level contents of a folder.',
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

// Load Flash-specific system prompt
let systemPrompt;
try {
  systemPrompt = await fs.readFile('./system-prompt-flash.md', 'utf-8');
  console.log('✅ Loaded system prompt from system-prompt-flash.md');
} catch (error) {
  console.error('⚠️  Failed to load system-prompt-flash.md, using default');
  systemPrompt = 'You are a helpful AI assistant with access to tools. Call ONE tool at a time.';
}

// Task steps - Flash will do one at a time
const tasks = [
  'Get the folder structure of the current directory',
  'Read the contents of package.json',
  "Create a new folder called 'test-folder'",
  "Create a new file called 'test-folder/hello.txt' with content 'Hello World'",
  "Edit the file 'test-folder/hello.txt' to change 'Hello World' to 'Hello from Flash!'",
  "Read the file 'test-folder/hello.txt' to verify the edit"
];

async function testFlash() {
  console.log('\n' + '═'.repeat(80));
  console.log(`🚀 FLASH TOOL TESTING - ${MODEL}`);
  console.log('═'.repeat(80));
  console.log('📡 Endpoint:', ENDPOINT);
  console.log('🤖 Model:', MODEL);
  console.log('🔑 API Key:', API_KEY ? '✓ Set' : '✗ Not set');
  console.log('═'.repeat(80) + '\n');

  if (!API_KEY) {
    console.error('❌ ERROR: API_KEY not found in .env file');
    process.exit(1);
  }

  try {
    let completedTasks = 0;

    // Process each task one at a time
    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      
      console.log('\n' + '═'.repeat(80));
      console.log(`📝 TASK ${i + 1}/${tasks.length}: ${task}`);
      console.log('═'.repeat(80) + '\n');

      const userMessage = `${task}. Just do this one task now.`;

      const response = await fetch(`${ENDPOINT}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': API_KEY
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: 'user', content: userMessage }
          ],
          tools: flashTools.map(tool => ({
            type: 'function',
            function: {
              name: tool.name,
              description: tool.description,
              parameters: tool.parameters
            }
          })),
          tool_choice: 'auto',
          temperature: 0,
          system: systemPrompt
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(`API Error: ${JSON.stringify(data)}`);
      }

      const message = data.choices[0].message;

      if (message.tool_calls && message.tool_calls.length > 0) {
        for (const toolCall of message.tool_calls) {
          const toolName = toolCall.function.name;
          const args = JSON.parse(toolCall.function.arguments);
          const result = await executeTool(toolName, args);
          
          if (result.success) {
            completedTasks++;
            console.log(`\n✅ Task ${i + 1} completed successfully!`);
          } else {
            console.log(`\n❌ Task ${i + 1} failed: ${result.error}`);
          }
        }
      } else {
        console.log('\n⚠️  No tool called for this task');
        console.log('Response:', message.content || '(No content)');
      }
    }

    console.log('\n' + '═'.repeat(80));
    console.log(`✨ COMPLETED ${completedTasks}/${tasks.length} TASKS`);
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

testFlash();
