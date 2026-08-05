using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using NzbDrone.Core.Discover;
using Sonarr.Http;

namespace Sonarr.Api.V5.Discover;

[V5ApiController("discover")]
public class DiscoverController : Controller
{
    private readonly IDiscoverService _discoverService;

    public DiscoverController(IDiscoverService discoverService)
    {
        _discoverService = discoverService;
    }

    [HttpGet]
    [Produces("application/json")]
    public Ok<List<DiscoverSeriesResource>> GetDiscover([FromQuery] string list = "trending", [FromQuery] int limit = 40)
    {
        var listType = Enum.TryParse<DiscoverListType>(list, true, out var parsed)
            ? parsed
            : DiscoverListType.Trending;

        // Clamp caller-supplied limit: guards the upstream request size and keeps
        // the (listType-limit) cache key space bounded.
        limit = Math.Clamp(limit, 1, 100);

        var resources = _discoverService.GetDiscoverSeries(listType, limit)
            .Select(s => s.MapToResource())
            .ToList();

        return TypedResults.Ok(resources);
    }

    [HttpGet("poster")]
    [Produces("application/json")]
    public Ok<DiscoverPosterResource> GetPoster([FromQuery] int tmdbId)
    {
        return TypedResults.Ok(new DiscoverPosterResource
        {
            Poster = _discoverService.GetTmdbPoster(tmdbId)
        });
    }
}
