using System.Collections.Generic;

namespace NzbDrone.Core.Discover
{
    public class DiscoverSeries
    {
        public string Title { get; set; }
        public int? Year { get; set; }
        public string Overview { get; set; }
        public int TvdbId { get; set; }
        public int TmdbId { get; set; }
        public string ImdbId { get; set; }
        public double? Rating { get; set; }
        public int? Votes { get; set; }
        public List<string> Genres { get; set; }
        public string Network { get; set; }
        public string Status { get; set; }
        public int? Runtime { get; set; }
        public string Poster { get; set; }

        // List-specific popularity signals (only some are populated per list type)
        public int? Watchers { get; set; }
        public int? ListCount { get; set; }

        public DiscoverSeries()
        {
            Genres = new List<string>();
        }
    }
}
