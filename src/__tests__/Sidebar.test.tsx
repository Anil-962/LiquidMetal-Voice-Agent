
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Layout from '../components/Layout';
import { AppMode } from '../types';

// Declare Jest globals to fix TypeScript errors when @types/jest is missing or not configured
declare const jest: any;
declare const describe: any;
declare const beforeEach: any;
declare const it: any;
declare const expect: any;

// Mock Props
const mockUser = { id: '1', name: 'Test User', email: 'test@test.com', token: '123' };
const mockOnModeChange = jest.fn();
const mockToggleTheme = jest.fn();

describe('Layout Sidebar Navigation', () => {
  
  beforeEach(() => {
    mockOnModeChange.mockClear();
  });

  it('renders all sidebar items including restored ones', () => {
    render(
      <Layout 
        currentMode={AppMode.LIVE_AGENT} 
        onModeChange={mockOnModeChange}
        user={mockUser}
        toggleTheme={mockToggleTheme}
      >
        <div>Content</div>
      </Layout>
    );

    // Check for "Raindrop Uplink"
    expect(screen.getByText('Raindrop Uplink')).toBeInTheDocument();
    
    // Check for "Image Gen"
    expect(screen.getByText('Image Gen')).toBeInTheDocument();

    // Check for standard item
    expect(screen.getByText('Gemini Direct')).toBeInTheDocument();
  });

  it('triggers onModeChange with correct mode when Raindrop Uplink is clicked', () => {
    render(
      <Layout 
        currentMode={AppMode.LIVE_AGENT} 
        onModeChange={mockOnModeChange}
        user={mockUser}
      >
        <div>Content</div>
      </Layout>
    );

    const raindropBtn = screen.getByText('Raindrop Uplink').closest('button');
    expect(raindropBtn).toBeDefined();
    if (raindropBtn) fireEvent.click(raindropBtn);

    expect(mockOnModeChange).toHaveBeenCalledWith(AppMode.RAINDROP);
  });

  it('triggers onModeChange with correct mode when Image Gen is clicked', () => {
    render(
      <Layout 
        currentMode={AppMode.LIVE_AGENT} 
        onModeChange={mockOnModeChange}
        user={mockUser}
      >
        <div>Content</div>
      </Layout>
    );

    const imgBtn = screen.getByText('Image Gen').closest('button');
    expect(imgBtn).toBeDefined();
    if (imgBtn) fireEvent.click(imgBtn);

    expect(mockOnModeChange).toHaveBeenCalledWith(AppMode.IMAGE_GEN);
  });
});
