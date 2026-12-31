package edu.hitms.resqroute.model;
import jakarta.persistence.*;
@Entity
@Table(name="inventory", uniqueConstraints=@UniqueConstraint(columnNames={"centreId","resourceType"}))
public class Inventory {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private String centreId;
 private String resourceType;
 private int quantity;
 public Inventory() {}
 public Inventory(String centreId,String resourceType,int quantity){this.centreId=centreId;this.resourceType=resourceType;this.quantity=quantity;}
 public Long getId(){return id;} public String getCentreId(){return centreId;} public void setCentreId(String v){centreId=v;}
 public String getResourceType(){return resourceType;} public void setResourceType(String v){resourceType=v;}
 public int getQuantity(){return quantity;} public void setQuantity(int v){quantity=v;}
}
