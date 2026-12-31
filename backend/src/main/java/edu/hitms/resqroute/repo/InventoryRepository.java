package edu.hitms.resqroute.repo;
import edu.hitms.resqroute.model.Inventory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface InventoryRepository extends JpaRepository<Inventory,Long> {
 List<Inventory> findByCentreId(String centreId);
 Optional<Inventory> findByCentreIdAndResourceType(String centreId,String resourceType);
}
