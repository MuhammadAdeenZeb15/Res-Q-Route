package edu.hitms.resqroute.dsa;
import edu.hitms.resqroute.model.RequestRecord;
import java.util.*;
/** DSA: PriorityQueue orders urgent requests first; older requests win ties. */
public class RequestPriorityQueue {
 private static final Map<String,Integer> RANK=Map.of("HIGH",1,"MEDIUM",2,"LOW",3);
 public static List<RequestRecord> order(List<RequestRecord> requests) {
  PriorityQueue<RequestRecord> pq=new PriorityQueue<>((a,b)->{
   int p=Integer.compare(RANK.getOrDefault(a.getPriority().toUpperCase(),3),RANK.getOrDefault(b.getPriority().toUpperCase(),3));
   return p!=0?p:a.getCreatedAt().compareTo(b.getCreatedAt());
  });
  for(RequestRecord r:requests) if("OPEN".equalsIgnoreCase(r.getStatus())) pq.offer(r);
  List<RequestRecord> result=new ArrayList<>(); while(!pq.isEmpty()) result.add(pq.poll()); return result;
 }
}
