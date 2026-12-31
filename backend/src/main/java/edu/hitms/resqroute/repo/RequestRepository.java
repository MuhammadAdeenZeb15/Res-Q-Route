package edu.hitms.resqroute.repo;
import edu.hitms.resqroute.model.RequestRecord;
import org.springframework.data.jpa.repository.JpaRepository;
public interface RequestRepository extends JpaRepository<RequestRecord,String> {}
