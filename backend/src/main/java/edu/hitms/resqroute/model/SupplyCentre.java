package edu.hitms.resqroute.model;
import jakarta.persistence.*;
@Entity
@Table(name="supply_centres")
public class SupplyCentre {
 @Id private String id;
 private String name;
 private String area;
 public SupplyCentre() {}
 public SupplyCentre(String id,String name,String area){this.id=id;this.name=name;this.area=area;}
 public String getId(){return id;} public void setId(String v){id=v;}
 public String getName(){return name;} public void setName(String v){name=v;}
 public String getArea(){return area;} public void setArea(String v){area=v;}
}
