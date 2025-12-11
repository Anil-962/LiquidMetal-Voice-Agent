import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import LiveAgent from '../components/LiveAgent';
import { useGeminiLive } from '../hooks/useGeminiLive';

// Declare Jest globals
declare const jest: any;
declare const describe: any;
declare const it: any;
declare const expect: any;
declare const beforeEach: any;

// Mock the hook
jest.mock('../hooks/useGeminiLive');

describe('LiveAgent Component', () => {
  const mockConnect = jest.fn();
  const mockDisconnect = jest.fn();
  const mockReset = jest.fn();
  
  const defaultHookValues = {
    status: 'disconnected',
    error: null,
    logs: [],
    volume: 0,
    connect: mockConnect,
    disconnect: mockDisconnect,
    manualReset: mockReset
  };

  beforeEach(() => {
    (useGeminiLive as any).mockReturnValue(defaultHookValues);
    jest.clearAllMocks();
  });

  it('renders "Start Conversation" when disconnected', () => {
    render(<LiveAgent />);
    expect(screen.getByText('Start Conversation')).toBeInTheDocument();
  });

  it('renders status badge and disables options when connecting', () => {
    (useGeminiLive as any).mockReturnValue({ ...defaultHookValues, status: 'connecting' });
    render(<LiveAgent />);
    
    expect(screen.getByText('connecting')).toBeInTheDocument();
    const select = screen.getByRole('combobox');
    expect(select).toBeDisabled();
    expect(screen.queryByText('Start Conversation')).not.toBeInTheDocument();
  });

  it('displays error banner with code when status is error', () => {
    (useGeminiLive as any).mockReturnValue({ 
      ...defaultHookValues, 
      status: 'error', 
      error: { message: 'Auth Failed', code: '401' } 
    });
    render(<LiveAgent />);
    
    expect(screen.getByText(/Connection Failed/i)).toBeInTheDocument();
    expect(screen.getByText('Auth Failed')).toBeInTheDocument();
    expect(screen.getByText('401')).toBeInTheDocument();
    
    // Check Retry Button
    const retryBtn = screen.getByText('Retry Now');
    fireEvent.click(retryBtn);
    expect(mockConnect).toHaveBeenCalledWith(false);
  });

  it('shows debug logs when toggle is clicked', () => {
    const logs = [{ timestamp: '2025-01-01T12:00:00.000Z', level: 'info', message: 'Test Log' }];
    (useGeminiLive as any).mockReturnValue({ ...defaultHookValues, logs });
    render(<LiveAgent />);
    
    const toggle = screen.getByText('▶ Show Debug Logs');
    fireEvent.click(toggle);
    
    expect(screen.getByText(/Test Log/i)).toBeInTheDocument();
    expect(screen.getByText('▼ Hide Debug Logs')).toBeInTheDocument();
  });

  it('calls reset when reset button is clicked', () => {
    (useGeminiLive as any).mockReturnValue({ ...defaultHookValues, status: 'connected' });
    render(<LiveAgent />);
    
    const resetBtn = screen.getByText('Reset');
    fireEvent.click(resetBtn);
    expect(mockReset).toHaveBeenCalled();
  });
});