import React from 'react';
import ReactDOM from 'react-dom/client';
import PopoutChart from './components/PopoutChart';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const params = new URLSearchParams(window.location.search);
const key = params.get('key');

const renderError = (message: string) => {
    rootElement.innerHTML = `<div style="display: flex; align-items: center; justify-content: center; height: 100vh; font-family: sans-serif; color: #E6EDF3; background-color: #0D1117; padding: 2rem;">${message}</div>`;
};

if (!key) {
    renderError("Error: No data key provided. This window can't be opened directly.");
} else {
    const dataString = sessionStorage.getItem(key);
    // Do not remove the item, in case the user reloads the popout window.
    // sessionStorage is automatically cleared when the main tab is closed.

    if (!dataString) {
        renderError("Error: Chart data not found or has expired. Please close this window and try popping out the chart again.");
    } else {
        try {
            const { chartData, config, columnDetails, theme } = JSON.parse(dataString);

            // Set theme on the root element
            const root = window.document.documentElement;
            root.classList.remove('light', 'dark');
            root.classList.add(theme);

            // Set the window title
            document.title = `Excalibur Chart: ${config.chartTitle || 'Analytics'}`;
            
            const reactRoot = ReactDOM.createRoot(rootElement);
            reactRoot.render(
              <React.StrictMode>
                <PopoutChart chartData={chartData} config={config} columnDetails={columnDetails} />
              </React.StrictMode>
            );
        } catch (error) {
            console.error("Failed to render popout chart:", error);
            renderError("An error occurred while trying to render the chart. The data might be malformed.");
        }
    }
}