package edu.hitms.resqroute.model;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity
@Table(name="requests")
public class RequestRecord {
 @Id @Column(length=20) private String id;
 private String requester;
 private int people;
 private String resourceType;
 private int quantity;
 private String priority;
 private String area;
 @Column(length=1000) private String details;
 private String status="OPEN";
 // Exact spot of the request (optional) and a landmark a driver can follow.
 private Double lat;
 private Double lng;
 private String address;
 private String assignedCentre;
 private LocalDateTime createdAt=LocalDateTime.now();
 public RequestRecord() {}
 public Double getLat(){return lat;} public void setLat(Double v){lat=v;}
 public Double getLng(){return lng;} public void setLng(Double v){lng=v;}
 public String getAddress(){return address;} public void setAddress(String v){address=v;}
 public String getId(){return id;} public void setId(String v){id=v;}
 public String getRequester(){return requester;} public void setRequester(String v){requester=v;}
 public int getPeople(){return people;} public void setPeople(int v){people=v;}
 public String getResourceType(){return resourceType;} public void setResourceType(String v){resourceType=v;}
 public int getQuantity(){return quantity;} public void setQuantity(int v){quantity=v;}
 public String getPriority(){return priority;} public void setPriority(String v){priority=v;}
 public String getArea(){return area;} public void setArea(String v){area=v;}
 public String getDetails(){return details;} public void setDetails(String v){details=v;}
 public String getStatus(){return status;} public void setStatus(String v){status=v;}
 public String getAssignedCentre(){return assignedCentre;} public void setAssignedCentre(String v){assignedCentre=v;}
 public LocalDateTime getCreatedAt(){return createdAt;} public void setCreatedAt(LocalDateTime v){createdAt=v;}
}
