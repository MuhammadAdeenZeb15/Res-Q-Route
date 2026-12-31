package edu.hitms.resqroute.dsa;

import java.util.*;

/** DSA: weighted graph (adjacency list) + Dijkstra on a small DEMO road network. */
public class RoadGraph {
    /** Approximate map position of each area (Hyderabad, Sindh). */
    public record Area(String name, double lat, double lng) {}
    public record Road(String from, String to, int weight) {}

    public static final List<Area> AREAS = List.of(
            new Area("Latifabad", 25.3650, 68.3550),
            new Area("Qasimabad", 25.4080, 68.3390),
            new Area("Autobahn", 25.3860, 68.3420),
            new Area("Saddar", 25.3920, 68.3720));

    public static final List<Road> ROADS = List.of(
            new Road("Latifabad", "Qasimabad", 4),
            new Road("Qasimabad", "Saddar", 6),
            new Road("Latifabad", "Saddar", 12),
            new Road("Qasimabad", "Autobahn", 3),
            new Road("Autobahn", "Saddar", 4));

    private final Map<String, Map<String, Integer>> graph = new HashMap<>();

    public RoadGraph() {
        for (Road r : ROADS) {
            graph.computeIfAbsent(r.from(), k -> new HashMap<>()).put(r.to(), r.weight());
            graph.computeIfAbsent(r.to(), k -> new HashMap<>()).put(r.from(), r.weight());
        }
    }

    public static boolean knows(String area) {
        return AREAS.stream().anyMatch(a -> a.name().equals(area));
    }

    private record Step(String node, int distance) {}

    public Map<String, Object> shortestPath(String start, String end) {
        String note = "Demo road weights, not live distances.";
        if (!graph.containsKey(start) || !graph.containsKey(end)) {
            return Map.of("distance", -1, "path", List.of(), "note", "Area is not in the demo road graph.");
        }
        Map<String, Integer> dist = new HashMap<>();
        Map<String, String> prev = new HashMap<>();
        PriorityQueue<Step> queue = new PriorityQueue<>(Comparator.comparingInt(Step::distance));
        dist.put(start, 0);
        queue.add(new Step(start, 0));
        while (!queue.isEmpty()) {
            Step step = queue.poll();
            if (step.distance() > dist.get(step.node())) continue; // outdated entry
            if (step.node().equals(end)) break;
            for (var edge : graph.get(step.node()).entrySet()) {
                int next = step.distance() + edge.getValue();
                if (next < dist.getOrDefault(edge.getKey(), Integer.MAX_VALUE)) {
                    dist.put(edge.getKey(), next);
                    prev.put(edge.getKey(), step.node());
                    queue.add(new Step(edge.getKey(), next));
                }
            }
        }
        if (!dist.containsKey(end)) return Map.of("distance", -1, "path", List.of(), "note", "No road connects these areas.");
        LinkedList<String> path = new LinkedList<>();
        for (String cur = end; cur != null; cur = prev.get(cur)) path.addFirst(cur);
        return Map.of("distance", dist.get(end), "path", path, "note", note);
    }
}
