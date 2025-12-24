export const extractTextFromUrl = async (url: string): Promise<string> => {
  try {
    // Note: Direct fetching often fails due to CORS. 
    // In a production app, this would use a backend proxy.
    // We attempt a fetch, but if it fails, we guide the user.
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to fetch URL: ${response.statusText}`);
    }
    const html = await response.text();
    
    // Basic parser to strip HTML tags
    const doc = new DOMParser().parseFromString(html, 'text/html');
    
    // Remove scripts and styles
    const scripts = doc.getElementsByTagName('script');
    const styles = doc.getElementsByTagName('style');
    for (let i = scripts.length - 1; i >= 0; i--) scripts[i].remove();
    for (let i = styles.length - 1; i >= 0; i--) styles[i].remove();
    
    const text = doc.body.textContent || "";
    // Clean up extra whitespace
    return text.replace(/\s+/g, ' ').trim();
  } catch (error) {
    console.warn("Direct fetch failed, likely CORS", error);
    throw new Error("Could not automatically read this website due to security restrictions (CORS). Please copy and paste the text manually.");
  }
};
