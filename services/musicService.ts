
export interface JamendoTrack {
  id: string;
  name: string;
  duration: number;
  artist_name: string;
  album_name: string;
  image: string;
  audio: string;
  audiodownload: string;
}

const JAMENDO_CLIENT_ID = '56d30c95'; // Generic demo client ID

export async function searchMusic(query: string): Promise<JamendoTrack[]> {
  try {
    if (!query || query.trim().length < 2) {
      return getTrendingMusic();
    }
    
    // Run both in parallel for speed and coverage
    const [jamendoResults, audiusResults] = await Promise.allSettled([
      searchJamendo(query),
      searchAudius(query)
    ]);

    let combined: JamendoTrack[] = [];
    
    if (jamendoResults.status === 'fulfilled') {
      combined = [...combined, ...jamendoResults.value];
    }
    
    if (audiusResults.status === 'fulfilled') {
      combined = [...combined, ...audiusResults.value];
    }

    return combined;
  } catch (error) {
    console.error("Critical error in searchMusic:", error);
    return [];
  }
}

async function getTrendingMusic(): Promise<JamendoTrack[]> {
  const clientIds = ['56d30c95', 'de8ba986', '0624898a'];
  const clientId = clientIds[Math.floor(Math.random() * clientIds.length)];
  
  try {
    const url = `https://api.jamendo.com/v3.0/tracks/?client_id=${clientId}&format=json&limit=10&order=popularity_week&audioformat=mp32`;
    const res = await fetch(url);
    const data = await res.json();
    
    if (data.results) {
      return data.results.map((item: any) => ({
        id: `jam-trend-${item.id}`,
        name: item.name,
        duration: item.duration,
        artist_name: item.artist_name,
        album_name: item.album_name,
        image: item.image,
        audio: item.audio,
        audiodownload: item.audiodownload || item.audio
      }));
    }
    return [];
  } catch (e) {
    return [];
  }
}

async function searchJamendo(query: string): Promise<JamendoTrack[]> {
  const clientIds = ['56d30c95', 'de8ba986', '0624898a'];
  const clientId = clientIds[Math.floor(Math.random() * clientIds.length)];

  try {
    const endpoints = [
      `https://api.jamendo.com/v3.0/tracks/?client_id=${clientId}&format=json&limit=15&namesearch=${encodeURIComponent(query)}&audioformat=mp32&order=popularity_total`,
      `https://api.jamendo.com/v3.0/tracks/?client_id=${clientId}&format=json&limit=15&search=${encodeURIComponent(query)}&audioformat=mp32&order=popularity_total`
    ];

    const responses = await Promise.allSettled(endpoints.map(url => fetch(url).then(res => res.json())));
    
    let allResults: any[] = [];
    responses.forEach(result => {
      if (result.status === 'fulfilled' && result.value.results) {
        allResults = [...allResults, ...result.value.results];
      }
    });

    if (allResults.length > 0) {
      const uniqueResults = Array.from(new Map(allResults.map(item => [item.id, item])).values());
      return uniqueResults.map((item: any) => ({
        id: `jam-${item.id}`,
        name: item.name,
        duration: item.duration,
        artist_name: item.artist_name,
        album_name: item.album_name,
        image: item.image,
        audio: item.audio,
        audiodownload: item.audiodownload || item.audio
      }));
    }
    return [];
  } catch (e) {
    return [];
  }
}

async function searchAudius(query: string): Promise<JamendoTrack[]> {
  try {
    // Get an Audius host
    const hostRes = await fetch('https://api.audius.co');
    const hostData = await hostRes.json();
    const host = hostData.data[0];

    const searchUrl = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=MUSICMAPS_APP`;
    const res = await fetch(searchUrl);
    const data = await res.json();

    if (data.data) {
      return data.data.map((track: any) => ({
        id: `aud-${track.id}`,
        name: track.title,
        duration: track.duration,
        artist_name: track.user.name,
        album_name: 'Audius',
        image: track.artwork?.['150x150'] || track.artwork?.['480x480'] || 'https://audius.org/favicon.ico',
        audio: `${host}/v1/tracks/${track.id}/stream?app_name=MUSICMAPS_APP`,
        audiodownload: `${host}/v1/tracks/${track.id}/stream?app_name=MUSICMAPS_APP`
      }));
    }
    return [];
  } catch (e) {
    console.error("Audius search failed:", e);
    return [];
  }
}

export async function downloadTrack(url: string): Promise<Blob> {
  try {
    const response = await fetch(url, {
      method: "GET",
      mode: "cors"
    });
    if (!response.ok) {
      throw new Error(`Failed to download audio: ${response.status} ${response.statusText}`);
    }
    return await response.blob();
  } catch (error) {
    console.error("Download error for URL:", url, error);
    // Try without CORS mode as fallback? No, browser will block anyway if needed.
    throw error;
  }
}
