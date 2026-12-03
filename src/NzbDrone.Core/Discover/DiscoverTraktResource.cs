using System.Collections.Generic;
using Newtonsoft.Json;

namespace NzbDrone.Core.Discover
{
    public class DiscoverTraktIds
    {
        public int? Trakt { get; set; }
        public string Slug { get; set; }
        public string Imdb { get; set; }
        public int? Tmdb { get; set; }
        public int? Tvdb { get; set; }
    }

    public class DiscoverTraktShow
    {
        public string Title { get; set; }
        public int? Year { get; set; }
        public string Overview { get; set; }
        public double? Rating { get; set; }
        public int? Votes { get; set; }
        public string Network { get; set; }
        public string Status { get; set; }
        public int? Runtime { get; set; }
        public List<string> Genres { get; set; }
        public DiscoverTraktIds Ids { get; set; }
        public DiscoverTraktImages Images { get; set; }
    }

    // Returned with extended=images. URLs come without a scheme, e.g. "media.trakt.tv/shows/1/medium/poster.webp".
    public class DiscoverTraktImages
    {
        public List<string> Poster { get; set; }
    }

    // Trending/anticipated/watched wrap the show; popular returns the show directly.
    public class DiscoverTraktResponse
    {
        public int? Watchers { get; set; }

        [JsonProperty("list_count")]
        public int? ListCount { get; set; }

        [JsonProperty("watcher_count")]
        public int? WatcherCount { get; set; }

        public DiscoverTraktShow Show { get; set; }
    }
}
