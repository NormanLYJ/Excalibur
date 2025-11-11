

import React from 'react';
import type { SavedQuery, Theme, ConnectionDetails, ConnectionStatus } from '../types';
import SavedQueries from './SavedQueries';
import { CloseIcon, SunIcon, MoonIcon } from './Icons';

interface MenuProps {
  isOpen: boolean;
  onClose: () => void;
  savedQueries: SavedQuery[];
  saveQuery: (name: string) => void;
  loadQuery: (query: SavedQuery) => void;
  deleteQuery: (id: number) => void;
  updateQueryName: (id: number, name: string) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  connectionDetails: ConnectionDetails;
  setConnectionDetails: React.Dispatch<React.SetStateAction<ConnectionDetails>>;
  connectionStatus: ConnectionStatus;
  handleConnect: () => void;
  handleDisconnect: () => void;
}

const Menu: React.FC<MenuProps> = ({
  isOpen,
  onClose,
  savedQueries,
  saveQuery,
  loadQuery,
  deleteQuery,
  updateQueryName,
  theme,
  setTheme,
  connectionDetails,
  setConnectionDetails,
  connectionStatus,
  handleConnect,
  handleDisconnect,
}) => {
  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  const handleDetailChange = (field: keyof ConnectionDetails, value: string) => {
    setConnectionDetails(prev => ({...prev, [field]: value}));
  };

  const isConnecting = connectionStatus === 'connecting';
  const isConnected = connectionStatus === 'connected';

  return (
    <div
      className={`fixed inset-0 z-50 transition-all duration-300 ${isOpen ? 'visible' : 'invisible'}`}
      aria-hidden={!isOpen}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black transition-opacity duration-300 ${isOpen ? 'opacity-50' : 'opacity-0'}`}
      />

      {/* Panel */}
      <div
        className={`relative w-80 h-full bg-light-panel dark:bg-background-light shadow-2xl flex flex-col transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        role="dialog"
        aria-modal="true"
      >
        <header className="flex items-center justify-between p-4 border-b border-light-border dark:border-border">
          <h2 className="text-xl font-bold">Menu</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-light-border dark:hover:bg-border transition-colors"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-grow p-4 overflow-y-auto">
          <SavedQueries
            queries={savedQueries}
            saveQuery={saveQuery}
            loadQuery={loadQuery}
            deleteQuery={deleteQuery}
            updateQueryName={updateQueryName}
          />
          
          <div className="mt-6 pt-6 border-t border-light-border dark:border-border">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold">Connection</h3>
              <div className="flex items-center gap-2">
                <span className={`capitalize text-xs font-semibold ${
                  isConnected ? 'text-accent-green' : isConnecting ? 'text-yellow-500' : connectionStatus === 'error' ? 'text-accent-red' : 'text-light-text-secondary dark:text-text-secondary'
                }`}>
                  {connectionStatus}
                </span>
                <div className={`w-2.5 h-2.5 rounded-full ${
                  isConnected ? 'bg-accent-green' : isConnecting ? 'bg-yellow-500 animate-pulse' : connectionStatus === 'error' ? 'bg-accent-red' : 'bg-light-text-secondary dark:bg-text-secondary'
                }`} />
              </div>
            </div>
            <div className="space-y-3">
              <div>
                  <label className="block text-sm font-medium mb-1 text-light-text-secondary dark:text-text-secondary">Host</label>
                  <input type="text" value={connectionDetails.host} onChange={e => handleDetailChange('host', e.target.value)} placeholder="localhost" disabled={isConnected || isConnecting} className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-secondary focus:outline-none disabled:opacity-50" />
              </div>
              <div>
                  <label className="block text-sm font-medium mb-1 text-light-text-secondary dark:text-text-secondary">Port</label>
                  <input type="text" value={connectionDetails.port} onChange={e => handleDetailChange('port', e.target.value)} placeholder="8000" disabled={isConnected || isConnecting} className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-secondary focus:outline-none disabled:opacity-50" />
              </div>
              <div>
                  <label className="block text-sm font-medium mb-1 text-light-text-secondary dark:text-text-secondary">Username</label>
                  <input type="text" value={connectionDetails.username} onChange={e => handleDetailChange('username', e.target.value)} placeholder="user" disabled={isConnected || isConnecting} className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-secondary focus:outline-none disabled:opacity-50" />
              </div>
              <div>
                  <label className="block text-sm font-medium mb-1 text-light-text-secondary dark:text-text-secondary">Password</label>
                  <input type="password" value={connectionDetails.password} onChange={e => handleDetailChange('password', e.target.value)} placeholder="optional" disabled={isConnected || isConnecting} className="w-full bg-light-background dark:bg-background-dark border border-light-border dark:border-border rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-secondary focus:outline-none disabled:opacity-50" />
              </div>
              <div className="flex gap-2 pt-2">
                {isConnected ? (
                  <button onClick={handleDisconnect} className="w-full px-4 py-2 text-sm text-white font-semibold rounded-lg shadow-md bg-accent-red hover:bg-red-500 transition-colors">Disconnect</button>
                ) : (
                  <button onClick={handleConnect} disabled={isConnecting} className="w-full px-4 py-2 text-sm text-white font-semibold rounded-lg shadow-md bg-accent-green hover:bg-green-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors">
                    {isConnecting ? 'Connecting...' : 'Connect'}
                  </button>
                )}
              </div>
            </div>
          </div>
          
        </div>

        <footer className="p-4 border-t border-light-border dark:border-border">
          <h3 className="text-lg font-semibold mb-3">Settings</h3>
          <div className="flex items-center justify-between p-2 rounded-lg bg-light-background dark:bg-background-dark">
            <span className="text-sm font-medium">Theme</span>
            <button
              onClick={toggleTheme}
              className="flex items-center gap-2 p-1.5 rounded-md bg-light-panel dark:bg-background-light border border-light-border dark:border-border"
            >
              <SunIcon className={`w-5 h-5 ${theme === 'light' ? 'text-primary' : 'text-light-text-secondary dark:text-text-secondary'}`} />
              <MoonIcon className={`w-5 h-5 ${theme === 'dark' ? 'text-primary' : 'text-light-text-secondary dark:text-text-secondary'}`} />
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default React.memo(Menu);
