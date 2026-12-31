package edu.hitms.resqroute.service;

import edu.hitms.resqroute.dsa.*;
import edu.hitms.resqroute.model.*;
import edu.hitms.resqroute.repo.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class ResqService {
    private static final Set<String> RESOURCES = Set.of("Water", "Food Packs", "First Aid", "Blankets");
    private static final Set<String> PRIORITIES = Set.of("HIGH", "MEDIUM", "LOW");

    private final RequestRepository requests;
    private final CentreRepository centres;
    private final InventoryRepository inventory;
    private final DeliveryRepository deliveries;
    private final RoadGraph roads = new RoadGraph();
    private final UndoStack undoStack = new UndoStack();

    public ResqService(RequestRepository r, CentreRepository c, InventoryRepository i, DeliveryRepository d) {
        requests = r; centres = c; inventory = i; deliveries = d;
    }

    public List<RequestRecord> allRequests() { return RequestPriorityQueue.order(requests.findAll()); }
    public List<RequestRecord> allRecords() { return requests.findAll(); }
    public List<SupplyCentre> allCentres() { return centres.findAll(); }
    public List<Inventory> allInventory() { return inventory.findAll(); }
    public List<Delivery> allDeliveries() { return deliveries.findAll(); }
    public Map<String, Object> route(String from, String to) { return roads.shortestPath(from, to); }

    private static void check(boolean ok, String message) {
        if (!ok) throw new IllegalArgumentException(message);
    }

    public RequestRecord create(RequestRecord in) {
        check(in.getRequester() != null && !in.getRequester().isBlank() && in.getRequester().length() <= 80,
                "Enter a name (up to 80 characters).");
        check(in.getPeople() >= 1 && in.getPeople() <= 100000 && in.getQuantity() >= 1 && in.getQuantity() <= 100000,
                "People and quantity must be between 1 and 100000.");
        check(in.getResourceType() != null && RESOURCES.contains(in.getResourceType()), "Choose a supply type.");
        check(in.getPriority() != null && PRIORITIES.contains(in.getPriority()), "Choose a priority.");
        check(in.getArea() != null && RoadGraph.knows(in.getArea()), "Choose an area on the map.");
        check(in.getDetails() == null || in.getDetails().length() <= 1000, "Details can be up to 1000 characters.");

        check((in.getLat() == null) == (in.getLng() == null), "Send both latitude and longitude, or neither.");
        check(in.getLat() == null || (in.getLat() >= 25.2 && in.getLat() <= 25.6 && in.getLng() >= 68.2 && in.getLng() <= 68.6),
                "The pinned spot is outside Hyderabad.");
        check(in.getAddress() == null || in.getAddress().length() <= 200, "Landmark can be up to 200 characters.");

        // Copy only the fields a user may set; id, status and time belong to the server.
        RequestRecord r = new RequestRecord();
        r.setRequester(in.getRequester().trim());
        r.setPeople(in.getPeople());
        r.setQuantity(in.getQuantity());
        r.setResourceType(in.getResourceType());
        r.setPriority(in.getPriority());
        r.setArea(in.getArea());
        r.setDetails(in.getDetails());
        r.setLat(in.getLat());
        r.setLng(in.getLng());
        r.setAddress(in.getAddress());
        String id;
        do { id = "RQ-" + (1000 + new Random().nextInt(9000)); } while (requests.existsById(id));
        r.setId(id);
        r.setStatus("OPEN");
        r.setCreatedAt(LocalDateTime.now());
        return requests.save(r);
    }

    /** Sends stock from the NEAREST centre that has enough of it. */
    @Transactional
    public Delivery assign(String requestId) {
        RequestRecord r = requests.findById(requestId).orElseThrow(() -> new IllegalArgumentException("Request not found."));
        check("OPEN".equalsIgnoreCase(r.getStatus()), "This request is not open.");

        SupplyCentre best = null;
        Inventory bestStock = null;
        Map<String, Object> bestRoute = null;
        for (SupplyCentre c : centres.findAll()) {
            Optional<Inventory> item = inventory.findByCentreIdAndResourceType(c.getId(), r.getResourceType());
            if (item.isEmpty() || item.get().getQuantity() < r.getQuantity()) continue;
            Map<String, Object> route = roads.shortestPath(c.getArea(), r.getArea());
            int distance = (int) route.get("distance");
            if (distance >= 0 && (bestRoute == null || distance < (int) bestRoute.get("distance"))) {
                best = c; bestStock = item.get(); bestRoute = route;
            }
        }
        check(best != null, "No supply centre has enough " + r.getResourceType() + " for this request.");

        bestStock.setQuantity(bestStock.getQuantity() - r.getQuantity());
        inventory.save(bestStock);
        Delivery d = new Delivery();
        d.setId("DL-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        d.setRequestId(r.getId());
        d.setCentreId(best.getId());
        d.setQuantity(r.getQuantity());
        @SuppressWarnings("unchecked")
        List<String> path = (List<String>) bestRoute.get("path");
        d.setRouteSummary(String.join(" > ", path));
        r.setStatus("ASSIGNED");
        r.setAssignedCentre(best.getId());
        requests.save(r);
        deliveries.save(d);
        undoStack.push(d.getId());
        return d;
    }

    @Transactional
    public Delivery complete(String id) {
        Delivery d = deliveries.findById(id).orElseThrow(() -> new IllegalArgumentException("Delivery not found."));
        check("ASSIGNED".equals(d.getStatus()), "This delivery is already completed.");
        d.setStatus("COMPLETED");
        deliveries.save(d);
        requests.findById(d.getRequestId()).ifPresent(r -> { r.setStatus("COMPLETED"); requests.save(r); });
        return d;
    }

    /** Reverses the latest dispatch that has not been delivered yet. */
    @Transactional
    public Map<String, Object> undo() {
        for (String id = undoStack.pop(); id != null; id = undoStack.pop()) {
            Delivery d = deliveries.findById(id).orElse(null);
            if (d == null || !"ASSIGNED".equals(d.getStatus())) continue;
            RequestRecord r = requests.findById(d.getRequestId()).orElseThrow();
            inventory.findByCentreIdAndResourceType(d.getCentreId(), r.getResourceType()).ifPresent(item -> {
                item.setQuantity(item.getQuantity() + d.getQuantity());
                inventory.save(item);
            });
            r.setStatus("OPEN");
            r.setAssignedCentre(null);
            requests.save(r);
            deliveries.delete(d);
            return Map.of("message", "Undone: " + r.getId() + " is waiting again and stock is restored.");
        }
        return Map.of("message", "Nothing to undo.");
    }

    public void seed() {
        if (centres.count() > 0) return;
        centres.saveAll(List.of(
                new SupplyCentre("SC-01", "Latifabad Community Store", "Latifabad"),
                new SupplyCentre("SC-02", "Qasimabad Help Point", "Qasimabad"),
                new SupplyCentre("SC-03", "Saddar Resource Desk", "Saddar")));
        inventory.saveAll(List.of(
                new Inventory("SC-01", "Water", 180), new Inventory("SC-01", "Food Packs", 90), new Inventory("SC-01", "First Aid", 35),
                new Inventory("SC-02", "Water", 120), new Inventory("SC-02", "Food Packs", 140), new Inventory("SC-02", "Blankets", 55),
                new Inventory("SC-03", "Water", 75), new Inventory("SC-03", "First Aid", 60), new Inventory("SC-03", "Blankets", 80)));
    }
}
