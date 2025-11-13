/**
 * Test file for AI tool calling with OpenAI SDK
 * Uses custom endpoint: https://api.hicap.ai/v1
 * Requires API-KEY header
 */

import 'dotenv/config';
import OpenAI from 'openai';
import { tools, todo_list, get_folder_tree_structure, get_file_content, create_file_or_folder, edit_file } from './tools.js';

// Initialize OpenAI client with custom endpoint
const client = new OpenAI({
  baseURL: 'https://api.hicap.ai/v1',
  apiKey: process.env.API_KEY,
  defaultHeaders: {
    'api-key': process.env.API_KEY
  }
});

// Tool definitions for OpenAI function calling
const toolDefinitions = [
  {
    type: 'function',
    function: {
      name: 'todo_list',
      description: 'Manage a TODO list for multi-step tasks. You MUST start by using this tool as your first action when you need to perform multiple steps. Then, you MUST use this tool again every time you complete a task to update the list and show progress.',
      parameters: {
        type: 'object',
        required: ['todos'],
        properties: {
          todos: {
            type: 'array',
            items: {
              type: 'object',
              required: ['task', 'done'],
              properties: {
                task: {
                  type: 'string',
                  description: 'Description of the task to be performed'
                },
                done: {
                  type: 'boolean',
                  description: 'Whether the task has been completed'
                }
              }
            },
            description: 'Array of tasks with their completion status'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_folder_tree_structure',
      description: 'Returns the top-level contents of a folder (files and subdirectories at that level only, not recursive). Use this to see what is directly inside a folder.',
      parameters: {
        type: 'object',
        required: ['path'],
        properties: {
          path: {
            type: 'string',
            description: 'The path to the folder to list contents for.'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_file_content',
      description: 'Read the contents of a file.',
      parameters: {
        type: 'object',
        required: ['path'],
        properties: {
          path: {
            type: 'string',
            description: 'The path of the file to read.'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'create_file_or_folder',
      description: 'Creates a new file or folder. This function will also create any necessary directories in the path if they don\'t exist.',
      parameters: {
        type: 'object',
        required: ['path', 'type'],
        properties: {
          path: {
            type: 'string',
            description: 'The path of the file or folder to create.'
          },
          type: {
            type: 'string',
            enum: ['file', 'folder'],
            description: 'The type of item to create. Can be \'file\' or \'folder\'.'
          },
          content: {
            type: 'string',
            description: 'The content of the file to create (only required when type is \'file\').'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description: 'Edit a file by providing exact text replacements. Use this tool to make precise changes to files by specifying the exact text to replace and the new text.',
      parameters: {
        type: 'object',
        required: ['filePath', 'edits'],
        properties: {
          filePath: {
            type: 'string',
            description: 'The path of the file to edit. It must be relative to the root of the project.'
          },
          edits: {
            type: 'array',
            items: {
              type: 'object',
              required: ['old_string', 'new_string'],
              properties: {
                old_string: {
                  type: 'string',
                  description: 'The exact text to replace in the file (must match exactly including whitespace)'
                },
                new_string: {
                  type: 'string',
                  description: 'The new text to replace the old_string with'
                }
              }
            },
            description: 'Array of edit operations to perform on the file'
          }
        }
      }
    }
  }
];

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
      result = await get_file_content(args.path);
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

// Main test function
async function testAIWithTools() {
  const MODEL = process.env.MODEL || 'claude-sonnet-4.5';

  console.log('\n' + '═'.repeat(80));
  console.log(`🚀 AI TOOL TESTING - ${MODEL}`);
  console.log('═'.repeat(80));
  console.log('📡 Endpoint: https://api.hicap.ai/v1');
  console.log('🤖 Model:', MODEL);
  console.log('🔑 API Key:', process.env.API_KEY ? '✓ Set from .env' : '✗ Not set in .env file');
  console.log('═'.repeat(80) + '\n');

  if (!process.env.API_KEY) {
    console.error('❌ ERROR: API_KEY not found in .env file');
    console.log('Please edit the .env file and add your API key\n');
    process.exit(1);
  }

  const systemPrompt = `You are a helpful AI assistant with access to tools via function calling.

IMPORTANT: You have access to tools through the standard function calling mechanism. When you need to use a tool, you should call it using the function calling API, NOT by writing XML or describing what you would do.

When given a task that requires multiple steps, you MUST:
1. Use the todo_list tool FIRST to create a task list
2. Execute each task using the available tools by calling them
3. Update the todo_list after completing each task by calling it again

You have these tools available:
- todo_list: Manage TODO lists with task tracking
- get_folder_tree_structure: View folder/directory structure
- get_file_content: Read file contents
- create_file_or_folder: Create new files or folders
- edit_file: Edit existing files by replacing text

Use the tools by calling them as functions, not by describing them in your response.`;

  const userMessage = "Test all available tools by doing the following tasks in order:\n1. Create a todo list with all the tasks below\n2. Get the folder structure of the current directory\n3. Read the contents of package.json\n4. Create a new folder called 'test-folder'\n5. Create a new file called 'test-folder/hello.txt' with content 'Hello World'\n6. Edit the file 'test-folder/hello.txt' to change 'Hello World' to 'Hello from Claude!'\n7. Read the updated file to verify the edit\n8. Update the todo list as you complete each task";

  try {
    console.log('┌' + '─'.repeat(78) + '┐');
    console.log('│ 💬 USER MESSAGE' + ' '.repeat(62) + '│');
    console.log('├' + '─'.repeat(78) + '┤');
    const messageLines = userMessage.split('\n');
    messageLines.forEach(line => {
      if (line.length > 76) {
        console.log(`│ ${line.substring(0, 76)}... │`);
      } else {
        console.log(`│ ${line}${' '.repeat(78 - line.length - 2)}│`);
      }
    });
    console.log('└' + '─'.repeat(78) + '┘\n');
    
    console.log(`📤 Sending request to ${MODEL}...\n`);

    const messages = [
      { role: 'user', content: userMessage }
    ];

    const useStreaming = process.env.STREAMING === 'true';
    
    let response = await client.chat.completions.create({
      model: MODEL,
      messages: messages,
      tools: toolDefinitions,
      tool_choice: 'auto',
      temperature: 0,
      system: systemPrompt,
      stream: useStreaming
    });


    let continueLoop = true;
    let iterationCount = 0;
    const maxIterations = 15;

    while (continueLoop && iterationCount < maxIterations) {
      iterationCount++;
      console.log(`\n${'▶'.repeat(40)} ITERATION ${iterationCount} ${'◀'.repeat(40)}\n`);
      
      const message = response.choices[0].message;

      // Add assistant message to conversation
      messages.push(message);

      // Check if there are tool calls
      if (message.tool_calls && message.tool_calls.length > 0) {
        console.log(`🛠️  Claude requested ${message.tool_calls.length} tool call(s)\n`);

        // Execute each tool call and collect results
        const toolResults = [];
        for (const toolCall of message.tool_calls) {
          const toolName = toolCall.function.name;
          const args = JSON.parse(toolCall.function.arguments);

          const result = await executeTool(toolName, args);

          toolResults.push({
            type: 'tool_result',
            tool_use_id: toolCall.id,
            content: JSON.stringify(result)
          });
        }

        // Add all tool results as a single user message
        messages.push({
          role: 'user',
          content: toolResults
        });
        
        // Get next response from AI
        response = await client.chat.completions.create({
          model: MODEL,
          messages: messages,
          tools: toolDefinitions,
          tool_choice: 'auto',
          temperature: 0,
          system: systemPrompt,
          stream: useStreaming
        });
      } else {
        // No more tool calls, print final response
        console.log('\n' + '═'.repeat(80));
        console.log('💭 CLAUDE\'S FINAL RESPONSE');
        console.log('═'.repeat(80));
        console.log(message.content || '(No content - check for errors)');
        console.log('═'.repeat(80));
        
        // Debug: Show if there were any tool calls in the raw message
        if (message.content && (message.content.includes('<function_calls>') || message.content.includes('<invoke'))) {
          console.log('\n⚠️  WARNING: Claude is generating XML-style tool calls in text instead of using function calling API');
          console.log('This may indicate the model is not properly configured for function calling at the API endpoint.');
        }
        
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

    if (error.response) {
      console.error('\n📡 Response Data:');
      console.error(JSON.stringify(error.response.data, null, 2));
    }

    if (error.status) {
      console.error('\n🔢 Status Code:', error.status);
    }

    if (error.headers) {
      console.error('\n📬 Response Headers:');
      console.error(JSON.stringify(error.headers, null, 2));
    }

    console.error('═'.repeat(80) + '\n');
  }
}

// Run the test
testAIWithTools();
