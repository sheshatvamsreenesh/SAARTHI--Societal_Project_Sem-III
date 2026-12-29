/** YouTube search for a topic. A search is used on purpose: individual videos are never invented. */
export function youtubeSearchUrl(topic: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${topic.trim()} tutorial for beginners`)}`;
}
