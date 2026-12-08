// AI-assisted: see AI-ATTRIBUTION.md
import {
  anything,
  capture,
  instance,
  mock,
  spy,
  verify,
  when,
} from "@typestrong/ts-mockito";
import { AuthToken, User } from "tweeter-shared";
import {
  PostStatusPresenter,
  PostStatusView,
} from "../../src/presenter/postStatus/PostStatusPresenter";
import { StatusService } from "../../src/model/service/StatusService";
import { UserService } from "../../src/model/service/UserService";
import { ServerFacade } from "../../src/net/ServerFacade";

describe("PostStatusPresenter integration", () => {
  let mockPostStatusView: PostStatusView;
  let postStatusPresenterSpy: PostStatusPresenter;
  let presenter: PostStatusPresenter;
  let statusServiceSpy: StatusService;
  const messageID = "posting-status-message";

  beforeEach(() => {
    mockPostStatusView = mock<PostStatusView>();
    when(
      mockPostStatusView.displayInfoMessage("Posting status...", 0),
    ).thenReturn(messageID);

    const postStatusViewInstance = instance(mockPostStatusView);
    postStatusPresenterSpy = spy<PostStatusPresenter>(
      new PostStatusPresenter(postStatusViewInstance),
    );
    presenter = instance(postStatusPresenterSpy);

    // Spy on the real service so the request still reaches the server.
    statusServiceSpy = spy<StatusService>(new StatusService());
    when(postStatusPresenterSpy.statusService).thenReturn(
      instance(statusServiceSpy),
    );
  });

  test("posts a status and appends it to the logged-in user's story", async () => {
    const alias = "@a";
    const password = "a";

    const [user, authToken]: [User, AuthToken] = await new UserService().login(
      alias,
      password,
    );
    const post = `Integration test status ${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}`;

    await presenter.submitPost(post, user, authToken);

    verify(
      mockPostStatusView.displayInfoMessage("Status posted!", 2000),
    ).once();
    verify(mockPostStatusView.displayErrorMessage(anything())).never();

    const [, postedStatus] = capture(statusServiceSpy.postStatus).last();
    const [storyPage] = await new ServerFacade().loadMoreStoryItems({
      token: authToken.token,
      userAlias: user.alias,
      pageSize: 100,
      lastItem: null,
    });
    const appendedStatus = storyPage.find(
      (status) => status.timestamp === postedStatus.timestamp,
    );

    expect(appendedStatus).toBeDefined();
    if (!appendedStatus) {
      throw new Error(
        "The newly posted status was not found in the user's story.",
      );
    }
    expect(appendedStatus.dto).toEqual(postedStatus.dto);
    expect(appendedStatus.post).toBe(post);
    expect(appendedStatus.user.dto).toEqual(user.dto);
    expect(appendedStatus.timestamp).toBe(postedStatus.timestamp);
  }, 30000);
});
