package edu.hitms.resqroute.dsa;

import java.util.ArrayDeque;
import java.util.Deque;

/** DSA: LIFO stack of recent delivery ids, so the latest dispatch can be undone (in memory). */
public class UndoStack {
    private final Deque<String> deliveryIds = new ArrayDeque<>();

    public void push(String id) { deliveryIds.push(id); }

    /** Returns null when there is nothing left to undo. */
    public String pop() { return deliveryIds.poll(); }
}
