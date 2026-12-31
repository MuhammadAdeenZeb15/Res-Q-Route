package edu.hitms.resqroute.controller;

import edu.hitms.resqroute.dsa.RoadGraph;
import edu.hitms.resqroute.model.*;
import edu.hitms.resqroute.service.ResqService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api")
public class ApiController {
    private final ResqService service;
    // One change at a time, so two users cannot spend the same stock (single server).
    private final Object writeLock = new Object();

    public ApiController(ResqService s) { service = s; }

    @GetMapping("/health") public Map<String, String> health() { return Map.of("status", "online", "app", "ResQRoute API"); }
    @PostMapping("/seed") public Map<String, String> seed() { synchronized (writeLock) { service.seed(); } return Map.of("message", "Demo supply centres and stock are ready."); }
    @GetMapping("/areas") public List<RoadGraph.Area> areas() { return RoadGraph.AREAS; }
    @GetMapping("/roads") public List<RoadGraph.Road> roads() { return RoadGraph.ROADS; }
    @GetMapping("/requests") public List<RequestRecord> requests() { return service.allRecords(); }
    @GetMapping("/requests/priority-order") public List<RequestRecord> priority() { return service.allRequests(); }
    @PostMapping("/requests") public RequestRecord create(@RequestBody RequestRecord r) { synchronized (writeLock) { return service.create(r); } }
    @PostMapping("/requests/{id}/assign") public Delivery assign(@PathVariable String id) { synchronized (writeLock) { return service.assign(id); } }
    @GetMapping("/centres") public List<SupplyCentre> centres() { return service.allCentres(); }
    @GetMapping("/inventory") public List<Inventory> inventory() { return service.allInventory(); }
    @GetMapping("/deliveries") public List<Delivery> deliveries() { return service.allDeliveries(); }
    @PatchMapping("/deliveries/{id}/complete") public Delivery complete(@PathVariable String id) { synchronized (writeLock) { return service.complete(id); } }
    @GetMapping("/route") public Map<String, Object> route(@RequestParam String from, @RequestParam String to) { return service.route(from, to); }
    @PostMapping("/undo") public Map<String, Object> undo() { synchronized (writeLock) { return service.undo(); } }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> badRequest(IllegalArgumentException e) { return Map.of("error", e.getMessage()); }
}
