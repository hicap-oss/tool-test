/**
 * Test file for Code Agent with multiple tools
 * Tests the system prompt from test-folder/test-prompt.md
 */

import 'dotenv/config';
import OpenAI from 'openai';
import fs from 'fs/promises';

// Initialize OpenAI client with custom endpoint
const client = new OpenAI({
  baseURL: 'https://api.hicap.ai/v1',
  apiKey: process.env.API_KEY,
  defaultHeaders: {
    'api-key': process.env.API_KEY
  }
});

const MODEL = process.env.MODEL || 'claude-sonnet-4.5';

// Tool definitions for the code agent
const toolDefinitions = [
  {
    type: 'function',
    function: {
      name: 'docs_semantic_search',
      description: 'Get documentation related to the given query using semantic search. This should be used for documentation only.',
      parameters: {
        type: 'object',
        required: ['query'],
        properties: {
          query: {
            type: 'string',
            description: 'The user query to search for.'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'find_direct_connections',
      description: 'Get the direct connections of a node by its name and an optional origin file path.',
      parameters: {
        type: 'object',
        required: ['name'],
        properties: {
          name: {
            type: 'string',
            description: 'The name of the node to get the direct connections for.'
          },
          path: {
            type: 'string',
            description: 'The origin file path of the node.'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_code',
      description: 'Get the code of a node by its name and an optional origin file path.',
      parameters: {
        type: 'object',
        required: ['name'],
        properties: {
          name: {
            type: 'string',
            description: 'The name of the node to get the code for.'
          },
          path: {
            type: 'string',
            description: 'The origin file path of the node.'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_usage_dependency_links',
      description: 'Get an adjacency list of nodes influenced by a node given its name.',
      parameters: {
        type: 'object',
        required: ['name'],
        properties: {
          name: {
            type: 'string',
            description: 'The name of the node to get the adjacency list for.'
          },
          path: {
            type: 'string',
            description: 'The origin file path of the node.'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_folder_tree_structure',
      description: 'Returns the folder tree structure of the given folder path.',
      parameters: {
        type: 'object',
        required: ['path'],
        properties: {
          path: {
            type: 'string',
            description: 'The path to the folder to get the tree structure for.'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'nodes_semantic_search',
      description: 'Get a list of nodes which functionality is related to the given query by semantic similarity.',
      parameters: {
        type: 'object',
        required: ['query'],
        properties: {
          query: {
            type: 'string',
            description: 'The user query to search for.'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'similar_to',
      description: 'Get similar node names to the given node name.',
      parameters: {
        type: 'object',
        required: ['name'],
        properties: {
          name: {
            type: 'string',
            description: 'The name of the node to find similar nodes for.'
          },
          path: {
            type: 'string',
            description: 'The origin file path of the node.'
          }
        }
      }
    }
  }
];

// Mock tool execution - returns fake data for testing
async function executeTool(toolName, args) {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`🔧 Tool Called: ${toolName.toUpperCase()}`);
  console.log(`${'='.repeat(80)}`);
  console.log('Arguments:', JSON.stringify(args, null, 2));
  console.log(`${'─'.repeat(80)}\n`);

  // Return mock data based on tool name
  const mockResults = {
    docs_semantic_search: {
      success: true,
      results: 'Mock documentation search results for: ' + args.query
    },
    find_direct_connections: {
      success: true,
      connections: ['MockNode1', 'MockNode2', 'MockNode3']
    },
    get_code: {
      success: true,
      code: 'function mockCode() { return "Mock code for ' + args.name + '"; }'
    },
    get_usage_dependency_links: {
      success: true,
      dependencies: ['dep1', 'dep2']
    },
    get_folder_tree_structure: {
      success: true,
      structure: 'mock-folder/\n  file1.js\n  file2.js'
    },
    nodes_semantic_search: {
      success: true,
      nodes: ['Node1', 'Node2']
    },
    similar_to: {
      success: true,
      similar: ['SimilarNode1', 'SimilarNode2']
    }
  };

  return mockResults[toolName] || { success: false, error: 'Unknown tool' };
}

// Main test function
async function testCodeAgent() {
  console.log('\n' + '═'.repeat(80));
  console.log(`🚀 CODE AGENT TOOL TESTING - ${MODEL}`);
  console.log('═'.repeat(80));
  console.log('📡 Endpoint: https://api.hicap.ai/v1');
  console.log('🤖 Model:', MODEL);
  console.log('🔑 API Key:', process.env.API_KEY ? '✓ Set' : '✗ Not set');
  console.log('═'.repeat(80) + '\n');

  if (!process.env.API_KEY) {
    console.error('❌ ERROR: API_KEY not found in .env file');
    process.exit(1);
  }

  // Read the system prompt from file
  let systemPrompt;
  try {
    systemPrompt = await fs.readFile('./test-folder/test-prompt.md', 'utf-8');
    console.log('✓ Loaded system prompt from test-prompt.md\n');
  } catch (error) {
    console.error('❌ Could not read test-prompt.md:', error.message);
    process.exit(1);
  }

  const userMessage = "What is the purpose of this repository? Use the appropriate tools to find out.";

  try {
    console.log('┌' + '─'.repeat(78) + '┐');
    console.log('│ 💬 USER MESSAGE' + ' '.repeat(62) + '│');
    console.log('├' + '─'.repeat(78) + '┤');
    const msgPadding = Math.max(0, 76 - userMessage.length);
    console.log(`│ ${userMessage}${' '.repeat(msgPadding)}│`);
    console.log('└' + '─'.repeat(78) + '┘\n');

    console.log('📤 Sending request...\n');

    const messages = [
      { role: 'user', content: userMessage }
    ];

    let response = await client.chat.completions.create({
      model: MODEL,
      messages: messages,
      tools: toolDefinitions,
      tool_choice: 'auto',
      temperature: 0,
      system: systemPrompt
    });

    let continueLoop = true;
    let iterationCount = 0;
    const maxIterations = 10;

    while (continueLoop && iterationCount < maxIterations) {
      iterationCount++;
      console.log(`\n${'▶'.repeat(40)} ITERATION ${iterationCount} ${'◀'.repeat(40)}\n`);

      const message = response.choices[0].message;

      // Add assistant message to conversation
      messages.push(message);

      // Check if there are tool calls
      if (message.tool_calls && message.tool_calls.length > 0) {
        console.log(`🛠️  Model requested ${message.tool_calls.length} tool call(s)\n`);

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
          system: systemPrompt
        });
      } else {
        // No more tool calls, print final response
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

    if (error.response) {
      console.error('\n📡 Response Data:');
      console.error(JSON.stringify(error.response.data, null, 2));
    }

    if (error.status) {
      console.error('\n🔢 Status Code:', error.status);
    }

    console.error('═'.repeat(80) + '\n');
  }
}

// Run the test
testCodeAgent();
