/**
 * Implementation of tools from the system-prompt.md
 * This file implements the todo_list tool functionality
 */

import fs from 'fs/promises';
import path from 'path';

/**
 * Todo List Tool - Manages a TODO list for multi-step tasks
 * @param {Array<{task: string, done: boolean}>} todos - Array of tasks with completion status
 * @returns {Object} Result of the todo list operation
 */
export async function todo_list(todos) {
  try {
    // Validate input
    if (!Array.isArray(todos)) {
      throw new Error('todos must be an array');
    }

    for (const todo of todos) {
      if (typeof todo.task !== 'string') {
        throw new Error('Each todo must have a task string');
      }
      if (typeof todo.done !== 'boolean') {
        throw new Error('Each todo must have a done boolean');
      }
    }

    // Format the todo list
    const todoList = todos.map((todo, index) => {
      const checkbox = todo.done ? '[x]' : '[ ]';
      return `${index + 1}. ${checkbox} ${todo.task}`;
    }).join('\n');

    // Calculate progress
    const completed = todos.filter(t => t.done).length;
    const total = todos.length;
    const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      success: true,
      todoList,
      progress: `${completed}/${total} tasks completed (${progress}%)`,
      todos
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get Folder Tree Structure - Returns folder tree structure (only top-level contents)
 * @param {string} folderPath - The path to the folder
 * @returns {Object} Folder tree structure
 */
export async function get_folder_tree_structure(folderPath) {
  try {
    const entries = await fs.readdir(folderPath, { withFileTypes: true });
    const result = [];

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const isLast = i === entries.length - 1;
      const connector = isLast ? '└── ' : '├── ';
      const fullPath = path.join(folderPath, entry.name);
      const type = entry.isDirectory() ? '📁' : '📄';

      result.push({
        name: entry.name,
        path: fullPath,
        isDirectory: entry.isDirectory(),
        display: `${connector}${type} ${entry.name}`
      });
    }

    return {
      success: true,
      path: folderPath,
      tree: result,
      display: result.map(r => r.display).join('\n'),
      totalItems: result.length,
      directories: result.filter(r => r.isDirectory).length,
      files: result.filter(r => !r.isDirectory).length
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get File Content - Reads the contents of a file
 * @param {string} filePath - The path of the file to read
 * @returns {Object} File content and metadata
 */
export async function get_file_content(filePath) {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    const stats = await fs.stat(filePath);
    const lines = content.split('\n');
    
    return {
      success: true,
      path: filePath,
      content,
      lines: lines.length,
      size: stats.size,
      modified: stats.mtime
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Create File or Folder - Creates a new file or folder
 * @param {string} path - The path of the file or folder to create
 * @param {string} type - The type of item to create ('file' or 'folder')
 * @param {string} content - The content of the file (only for type='file')
 * @returns {Object} Result of the operation
 */
export async function create_file_or_folder(path, type, content = '') {
  try {
    if (type === 'folder') {
      await fs.mkdir(path, { recursive: true });
      return {
        success: true,
        message: `Folder created: ${path}`,
        path,
        type: 'folder'
      };
    } else if (type === 'file') {
      // Create parent directory if it doesn't exist
      const dir = path.substring(0, path.lastIndexOf('/'));
      if (dir) {
        await fs.mkdir(dir, { recursive: true });
      }
      await fs.writeFile(path, content, 'utf-8');
      return {
        success: true,
        message: `File created: ${path}`,
        path,
        type: 'file',
        size: content.length
      };
    } else {
      throw new Error('Type must be either "file" or "folder"');
    }
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Edit File - Edits a file by replacing exact text
 * @param {string} filePath - The path of the file to edit
 * @param {Array<{old_string: string, new_string: string}>} edits - Array of edit operations
 * @returns {Object} Result of the operation
 */
export async function edit_file(filePath, edits) {
  try {
    // Read current file content
    let content = await fs.readFile(filePath, 'utf-8');
    const originalContent = content;
    
    // Apply each edit
    let editCount = 0;
    for (const edit of edits) {
      if (!edit.old_string || edit.new_string === undefined) {
        throw new Error('Each edit must have old_string and new_string properties');
      }
      
      // Check if old_string exists in content
      if (!content.includes(edit.old_string)) {
        throw new Error(`Text not found in file: "${edit.old_string.substring(0, 50)}..."`);
      }
      
      // Replace old_string with new_string
      content = content.replace(edit.old_string, edit.new_string);
      editCount++;
    }
    
    // Write the modified content back to file
    await fs.writeFile(filePath, content, 'utf-8');
    
    return {
      success: true,
      message: `File edited successfully: ${filePath}`,
      path: filePath,
      editsApplied: editCount,
      originalSize: originalContent.length,
      newSize: content.length
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

// Export all tools
export const tools = {
  todo_list,
  get_folder_tree_structure,
  get_file_content,
  create_file_or_folder,
  edit_file
};
