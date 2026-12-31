package edu.hitms.resqroute.model;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity
@Table(name="deliveries")
public class Delivery {
 @Id @Column(length=24) private String id;
 private String requestId;
 private String centreId;
 private int quantity;
 private String status="ASSIGNED";
 private String routeSummary;
 private LocalDateTime createdAt=LocalDateTime.now();
 public Delivery() {}
 public String getId(){return id;} public void setId(String v){id=v;}
 public String getRequestId(){return requestId;} public void setRequestId(String v){requestId=v;}
 public String getCentreId(){return centreId;} public void setCentreId(String v){centreId=v;}
 public int getQuantity(){return quantity;} public void setQuantity(int v){quantity=v;}
 public String getStatus(){return status;} public void setStatus(String v){status=v;}
 public String getRouteSummary(){return routeSummary;} public void setRouteSummary(String v){routeSummary=v;}
 public LocalDateTime getCreatedAt(){return createdAt;} public void setCreatedAt(LocalDateTime v){createdAt=v;}
}
